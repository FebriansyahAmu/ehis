// billingInvoiceService — lifecycle Invoice + Payment (Slice 2a). Charge tetap PROYEKSI order
// (billingProjectionService); Invoice = header persist (lazy-create); total/sisa/status DIHITUNG
// (proyeksi − Σ payment). Bayar = SATU pintu (Kasir) — kasir di-resolve server dari actor (anti-spoof),
// void bukan delete. Nomor INV/KW via BillingCounter. Layered: dipanggil route (gate billing.*).

import { transaction, type Tx } from "@/lib/db/prisma";
import * as invoiceDal from "@/lib/dal/billing/invoiceDal";
import * as invoiceItemDal from "@/lib/dal/billing/invoiceItemDal";
import * as itemAdjustmentDal from "@/lib/dal/billing/itemAdjustmentDal";
import * as auditLogDal from "@/lib/dal/billing/auditLogDal";
import * as paymentDal from "@/lib/dal/billing/paymentDal";
import * as billingReadDal from "@/lib/dal/billing/billingReadDal";
import { billingProjectionService } from "./billingProjectionService";
import { catatAudit, type AuditMeta } from "./catatAudit";
import { listKoreksi } from "./koreksiTagihanService";
import { nomorDokumen } from "./nomorDokumen";
import { nilaiBersih, rincianBersih, rincianFinal } from "./rincianTagihan";
import { TANPA_PENYESUAIAN, kamarBelumBertarif, lebihBayar, sisaTagihan, statusBayar, totalTagihan } from "@/lib/billing/hitungTagihan";
import { pastikanKwitansiBisaBatal, pastikanShiftBerjalan } from "./jagaShift";
import { pastikanUangBolehBerubah } from "./jagaUang";
import { resolveActorNama } from "@/lib/services/actorName";
import { Errors } from "@/lib/errors/appError";
import { simpanSekali } from "@/lib/errors/unik";
import { rsEndOfDay, rsStartOfDay } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { InvoiceEntity } from "@/lib/dal/billing/invoiceDal";
import type { InvoiceItemData } from "@/lib/dal/billing/invoiceItemDal";
import type { AuditLogEntity } from "@/lib/dal/billing/auditLogDal";
import type { PaymentEntity } from "@/lib/dal/billing/paymentDal";
import type { BillingChargeDTO } from "@/lib/schemas/billing/projection";
import type { AuditEventDTO, AuditDiffDTO } from "@/lib/schemas/billing/audit";
import type {
  PaymentInput, PaymentDTO, InvoiceStateDTO, RecentPaymentDTO, PaymentSummaryDTO,
  InvoiceAdjustmentInput, BillingRingkasDTO, InvoiceFinalizeInput, InvoiceReopenInput,
  ItemAdjustmentInput,
} from "@/lib/schemas/billing/payment";

const SUDAH_DIBATALKAN = "Pembayaran sudah dibatalkan sebelumnya";
const SUDAH_FINAL = "Tagihan sudah difinalisasi — batalkan finalisasi untuk menyesuaikan";
const TERCATAT_LALU_BATAL = "Pembayaran ini sudah tercatat lalu dibatalkan. Kirim sekali lagi bila uangnya memang diterima lagi.";

function toAuditDTO(r: AuditLogEntity): AuditEventDTO {
  const meta = (r.meta ?? {}) as AuditMeta;
  return {
    id: r.id,
    at: r.createdAt.toISOString(),
    invoiceId: r.invoiceId,
    action: r.action,
    actor: { name: r.actorNama, role: r.actorRole ?? "" },
    summary: r.summary,
    amount: r.amount ?? undefined,
    reason: r.reason ?? undefined,
    noKwitansi: r.noKwitansi ?? undefined,
    target: meta.target,
    diff: meta.diff,
  };
}

function ageFrom(tglLahir: Date | null): number {
  if (!tglLahir) return 0;
  const ms = Date.now() - tglLahir.getTime();
  return ms > 0 ? Math.floor(ms / (365.25 * 24 * 3600 * 1000)) : 0;
}

/** Charge proyeksi → data baris snapshot (ditulis saat finalize). */
function toSnapshotData(c: BillingChargeDTO): InvoiceItemData {
  return {
    tanggal: new Date(c.tanggalISO),
    nama: c.nama,
    sourceModul: c.sourceModul,
    sourceRef: c.sourceRef,
    kategori: c.kategori,
    qty: c.qty,
    satuan: c.satuan,
    hargaSatuan: c.hargaSatuan,
    coverage: c.coverage,
    untariffed: !!c.untariffed,
  };
}

/** Rp reduksi aktual saat SET penyesuaian (dari gross baris). void = seluruh gross. */
function computeReduksi(jenis: string, mode: string | null, nilai: number, gross: number): number {
  if (jenis === "void") return gross;
  if (mode === "pct") return Math.min(gross, Math.round((gross * nilai) / 100));
  return Math.min(gross, nilai); // rp
}

async function pastikanMasihDraft(invoiceId: string, tx: Tx) {
  const draft = await invoiceDal.kunciDraft(invoiceId, tx);
  if (!draft) throw Errors.forbiddenState(SUDAH_FINAL);
  return draft;
}

function toPaymentDTO(p: PaymentEntity, shiftTertutup: boolean): PaymentDTO {
  return {
    id: p.id,
    noKwitansi: p.noKwitansi,
    metode: p.metode,
    kategori: p.kategori,
    nominal: p.nominal,
    kasir: p.kasir,
    source: p.source,
    bank: p.bank,
    noRef: p.noRef,
    catatan: p.catatan,
    voided: p.voided,
    voidReason: p.voidReason,
    shiftTertutup,
    createdAt: p.createdAt.toISOString(),
  };
}

async function susunPembayaran(payments: PaymentEntity[]): Promise<PaymentDTO[]> {
  const tertutup = await paymentDal.idShiftTertutup(payments.map(({ id }) => id));
  return payments.map((p) => toPaymentDTO(p, tertutup.has(p.id)));
}

/** Komposisi state = proyeksi charge + invoice header + payment → total/sisa/status. */
async function buildState(
  kunjunganId: string, invoice: InvoiceEntity | null, payments: PaymentEntity[],
): Promise<InvoiceStateDTO> {
  const isFinal = invoice?.status === "Final";
  const [proj, headers, pembayaran, final, koreksi] = await Promise.all([
    billingProjectionService.projectByKunjungan(kunjunganId),
    billingReadDal.findKunjunganHeaders([kunjunganId]),
    susunPembayaran(payments),
    isFinal ? rincianFinal(invoice.id) : null,
    listKoreksi(invoice),
  ]);
  const hdr = headers[0];

  // Charge: Draft = proyeksi HIDUP (proj) · Final = SNAPSHOT beku (InvoiceItem). Header
  // (pasien/unit/penjamin/kelas/SEP) selalu dari proyeksi (identitas tak dibekukan).
  const { items, subtotal } = final ?? (await rincianBersih(proj.items, invoice?.id));
  const bruto = items.filter((it) => !it.voided).reduce((jumlah, it) => jumlah + it.qty * it.hargaSatuan, 0);
  const untariffedCount = items.filter((it) => it.untariffed && !it.voided).length;

  const dibayar = payments.filter((p) => !p.voided).reduce((s, p) => s + p.nominal, 0);
  const { diskonInvoice, materai, ppnPct } = invoice ?? TANPA_PENYESUAIAN;
  const totalKoreksi = invoice?.totalKoreksi ?? 0;
  const grandTotal = totalTagihan(subtotal, { diskonInvoice, materai, ppnPct }) - totalKoreksi;

  return {
    invoiceId: invoice?.id ?? null,
    noInvoice: invoice?.noInvoice ?? null,
    kunjunganId: proj.kunjunganId,
    noKunjungan: proj.noKunjungan,
    unit: proj.unit,
    status: statusBayar({ bruto, total: grandTotal, dibayar }),
    lifecycle: isFinal ? "Final" : "Draft",
    finalizedAt: invoice?.finalizedAt ? invoice.finalizedAt.toISOString() : null,
    finalizedBy: invoice?.finalizedBy ?? null,
    locked: proj.locked,
    selesaiAt: proj.selesaiAt,
    waktuKunjungan: hdr?.waktuKunjungan ? hdr.waktuKunjungan.toISOString() : null,
    pasien: {
      noRM: proj.pasien.noRM,
      nama: proj.pasien.nama,
      gender: hdr?.pasien.gender === "P" ? "P" : "L",
      age: ageFrom(hdr?.pasien.tanggalLahir ?? null),
    },
    penjaminTipe: proj.penjaminTipe,
    dpjp: null,
    kelas: proj.kelas,
    noSep: proj.noSep,
    items,
    subtotal,
    untariffedCount,
    diskonInvoice, materai, ppnPct,
    koreksi, totalKoreksi,
    grandTotal, dibayar, sisa: sisaTagihan(grandTotal, dibayar), lebihBayar: lebihBayar(isFinal, grandTotal, dibayar),
    payments: pembayaran,
    version: invoice?.version ?? 0,
  };
}

/** State invoice untuk 1 kunjungan (tidak membuat invoice). */
async function getInvoiceState(kunjunganId: string): Promise<InvoiceStateDTO> {
  const invoice = await invoiceDal.findByKunjungan(kunjunganId);
  const payments = invoice ? await paymentDal.listByInvoice(invoice.id) : [];
  return buildState(kunjunganId, invoice, payments);
}

/**
 * Ringkas billing 1 kunjungan untuk konsumen KLINIS (widget/gate discharge di rekam medis).
 * Reuse getInvoiceState lalu slim → cukup status + sisa. Route memakai gate klinis
 * (clinical.rekammedis:read), bukan billing.invoice — staf medis boleh lihat sisa tagihan pasiennya.
 */
async function getRingkas(kunjunganId: string): Promise<BillingRingkasDTO> {
  const s = await getInvoiceState(kunjunganId);
  // Breakdown per kategori dari item proyeksi — NET sesudah penyesuaian per-baris (Σ = subtotal).
  const map = new Map<string, number>();
  for (const it of s.items) {
    map.set(it.kategori, (map.get(it.kategori) ?? 0) + nilaiBersih(it));
  }
  for (const { kategori, nilai } of s.koreksi.flatMap((nota) => nota.items)) {
    map.set(kategori, Math.max(0, (map.get(kategori) ?? 0) - nilai));
  }
  return {
    invoiceId: s.invoiceId,
    status: s.status,
    lifecycle: s.lifecycle,
    penjaminTipe: s.penjaminTipe,
    subtotal: Math.max(0, s.subtotal - s.totalKoreksi),
    grandTotal: s.grandTotal,
    dibayar: s.dibayar,
    sisa: s.sisa,
    lebihBayar: s.lebihBayar,
    untariffedCount: s.untariffedCount,
    byKategori: [...map.entries()].map(([kategori, total]) => ({ kategori, total })),
  };
}

/** Resolve-or-create Invoice (lazy). Aman terhadap race via unique(kunjunganId) → re-find. */
async function resolveInvoice(kunjunganId: string, kasirNama: string, actor: Actor): Promise<InvoiceEntity> {
  const existing = await invoiceDal.findByKunjungan(kunjunganId);
  if (existing) return existing;
  try {
    return await transaction(async (tx) => {
      const noInvoice = await nomorDokumen("INV", tx);
      const created = await invoiceDal.create(
        { kunjunganId, noInvoice, createdBy: kasirNama, authorUserId: actor.userId }, tx,
      );
      await catatAudit(tx, created.id, kunjunganId, actor, kasirNama, {
        action: "invoice.create",
        summary: "Draft invoice dibuka",
        meta: { target: { type: "invoice", id: created.id, label: noInvoice } },
      });
      return created;
    });
  } catch (e) {
    const again = await invoiceDal.findByKunjungan(kunjunganId); // race: dibuat konkuren
    if (again) return again;
    throw e;
  }
}

async function pembayaranTercatat(kunjunganId: string, permintaanId: string | undefined, actor: Actor): Promise<string | null> {
  const payment = permintaanId ? await paymentDal.findById(permintaanId) : null;
  if (!payment || payment.authorUserId !== actor.userId) return null;
  const invoice = await invoiceDal.findByKunjungan(kunjunganId);
  if (payment.invoiceId !== invoice?.id) return null;
  if (payment.voided) throw Errors.conflict(TERCATAT_LALU_BATAL);
  return payment.id;
}

async function catatPembayaran(
  kunjunganId: string, input: PaymentInput, actor: Actor, permintaanId: string | undefined,
): Promise<string> {
  const isRefund = input.kategori === "Refund";
  const nominal = isRefund ? -input.nominal : input.nominal;
  const tagihan = input.kategori === "Pembayaran" ? (await getInvoiceState(kunjunganId)).grandTotal : undefined;
  await pastikanUangBolehBerubah(kunjunganId, { perubahan: nominal, tagihan });
  const kasir = await resolveActorNama(actor);
  const invoice = await resolveInvoice(kunjunganId, kasir, actor);

  return transaction(async (tx) => {
    await pastikanUangBolehBerubah(kunjunganId, { perubahan: nominal, tagihan }, tx);
    if (input.shiftId) await pastikanShiftBerjalan(input.shiftId, actor, tx);
    const noKwitansi = await nomorDokumen("KW", tx);
    const payment = await paymentDal.create({
      id: permintaanId,
      invoiceId: invoice.id,
      noKwitansi,
      metode: input.metode,
      kategori: input.kategori,
      nominal,
      kasir,
      authorUserId: actor.userId,
      shiftId: input.shiftId ?? null,
      source: input.source ?? null,
      bank: input.bank ?? null,
      noRef: input.noRef ?? null,
      bukti: input.bukti ?? null,
      catatan: input.catatan ?? null,
    }, tx);
    await catatAudit(tx, invoice.id, kunjunganId, actor, kasir, {
      action: isRefund ? "payment.refund" : "payment.add",
      summary: `${input.kategori} via ${input.metode}`,
      amount: input.nominal,
      reason: isRefund ? (input.catatan ?? null) : null,
      noKwitansi,
      meta: { target: { type: "payment" } },
    });
    return payment.id;
  });
}

async function finalisasiBilaLunas(kunjunganId: string, actor: Actor): Promise<InvoiceStateDTO> {
  const state = await getInvoiceState(kunjunganId);
  if (state.lifecycle !== "Draft" || state.subtotal <= 0 || state.sisa > 0 || kamarBelumBertarif(state.items)) return state;
  try {
    return await finalizeInvoice(kunjunganId, { force: true }, actor);
  } catch {
    return state;
  }
}

async function recordPayment(
  kunjunganId: string, input: PaymentInput, actor: Actor, permintaanId?: string,
): Promise<InvoiceStateDTO> {
  const tercatat = () => pembayaranTercatat(kunjunganId, permintaanId, actor);
  if (!(await tercatat())) await simpanSekali(() => catatPembayaran(kunjunganId, input, actor, permintaanId), tercatat);
  return input.kategori === "Pembayaran" ? finalisasiBilaLunas(kunjunganId, actor) : getInvoiceState(kunjunganId);
}

/** Set penyesuaian level-invoice (diskon/materai/PPN). Lazy-create invoice; guard subtotal + versi. */
async function setAdjustment(
  kunjunganId: string, input: InvoiceAdjustmentInput, actor: Actor,
): Promise<InvoiceStateDTO> {
  const proj = await billingProjectionService.projectByKunjungan(kunjunganId); // guard 404 + subtotal
  if (input.diskonInvoice > proj.subtotal) {
    throw Errors.validation("Diskon invoice tidak boleh melebihi subtotal tagihan");
  }
  const kasir = await resolveActorNama(actor);
  const invoice = await resolveInvoice(kunjunganId, kasir, actor);

  await transaction(async (tx) => {
    const before = await pastikanMasihDraft(invoice.id, tx);
    const count = await invoiceDal.updateAdjustment(
      invoice.id,
      { diskonInvoice: input.diskonInvoice, materai: input.materai, ppnPct: input.ppnPct, catatan: input.alasan ?? null },
      input.expectedVersion,
      tx,
    );
    if (count === 0) throw Errors.conflictVersion("Invoice telah diubah — muat ulang lalu coba lagi");

    const diff: AuditDiffDTO[] = [];
    if (before.diskonInvoice !== input.diskonInvoice) diff.push({ field: "Diskon Invoice", before: before.diskonInvoice, after: input.diskonInvoice, isMoney: true });
    if (before.materai !== input.materai) diff.push({ field: "Materai", before: before.materai, after: input.materai, isMoney: true });
    if (before.ppnPct !== input.ppnPct) diff.push({ field: "PPN %", before: before.ppnPct, after: input.ppnPct });
    await catatAudit(tx, invoice.id, kunjunganId, actor, kasir, {
      action: "invoice.diskon",
      summary: "Penyesuaian invoice diperbarui",
      amount: input.diskonInvoice || null,
      reason: input.alasan ?? null,
      meta: diff.length ? { diff } : undefined,
    });
  });

  return getInvoiceState(kunjunganId);
}

/** Void 1 pembayaran (bukan delete). Verifikasi payment ∈ invoice kunjungan (anti-IDOR). */
async function voidPayment(
  kunjunganId: string, paymentId: string, alasan: string, actor: Actor,
): Promise<InvoiceStateDTO> {
  const invoice = await invoiceDal.findByKunjungan(kunjunganId);
  if (!invoice) throw Errors.notFound("Invoice tidak ditemukan untuk kunjungan ini");
  const payment = await paymentDal.findById(paymentId);
  if (!payment || payment.invoiceId !== invoice.id) throw Errors.notFound("Pembayaran tidak ditemukan");

  if (payment.voided) throw Errors.validation(SUDAH_DIBATALKAN);

  const voidedBy = await resolveActorNama(actor);
  await transaction(async (tx) => {
    await pastikanUangBolehBerubah(kunjunganId, { perubahan: -payment.nominal }, tx);
    await pastikanKwitansiBisaBatal(payment, tx);
    const count = await paymentDal.voidGuarded(paymentId, invoice.id, { voidReason: alasan, voidedBy }, tx);
    if (count === 0) throw Errors.validation(SUDAH_DIBATALKAN);
    await catatAudit(tx, invoice.id, kunjunganId, actor, voidedBy, {
      action: "payment.void",
      summary: `Pembayaran ${payment.noKwitansi} dibatalkan`,
      amount: Math.abs(payment.nominal),
      reason: alasan,
      noKwitansi: payment.noKwitansi,
      meta: { target: { type: "payment", id: payment.id } },
    });
  });

  return getInvoiceState(kunjunganId);
}

/**
 * Finalisasi tagihan (Draft → Final). BEKUKAN charge proyeksi → snapshot billing.InvoiceItem
 * dalam 1 tx. Aksi BILLING (gate billing.invoice:update) — TIDAK dipicu discharge klinis.
 * Guard: subtotal > 0; untariffed > 0 ditolak kecuali `force` (peringatan FE). Idempoten via
 * setFinal (where status='Draft'). Payment tetap boleh setelah Final (bayar tagihan beku).
 */
async function finalizeInvoice(
  kunjunganId: string, input: InvoiceFinalizeInput, actor: Actor,
): Promise<InvoiceStateDTO> {
  const sebelum = await invoiceDal.findByKunjungan(kunjunganId);
  const proj = await billingProjectionService.projectByKunjungan(kunjunganId); // 404 guard + baris snapshot
  if (proj.subtotal <= 0) throw Errors.validation("Tidak ada tagihan untuk difinalisasi");
  if (proj.untariffedCount > 0 && !input.force) {
    throw Errors.validation(
      `Ada ${proj.untariffedCount} item belum bertarif (Rp0). Konfirmasi untuk tetap memfinalisasi.`,
      { untariffedCount: proj.untariffedCount },
    );
  }
  const nama = await resolveActorNama(actor);
  const invoice = await resolveInvoice(kunjunganId, nama, actor);

  await transaction(async (tx) => {
    const penyesuaian = await invoiceDal.kunciDraft(invoice.id, tx);
    if (!penyesuaian) throw Errors.forbiddenState("Tagihan sudah difinalisasi");
    const { subtotal } = await rincianBersih(proj.items, invoice.id, tx);
    const count = await invoiceDal.setFinal(
      invoice.id,
      { finalizedBy: nama, finalizedByUserId: actor.userId, totalFinal: totalTagihan(subtotal, penyesuaian) },
      input.expectedVersion ?? sebelum?.version,
      tx,
    );
    if (count === 0) throw Errors.conflictVersion("Invoice telah diubah — muat ulang lalu coba lagi");
    await invoiceItemDal.deleteByInvoice(invoice.id, tx); // idempoten (Draft harusnya kosong)
    await invoiceItemDal.createMany(invoice.id, proj.items.map(toSnapshotData), tx);
    await catatAudit(tx, invoice.id, kunjunganId, actor, nama, {
      action: "invoice.finalize",
      summary: `Tagihan difinalisasi · ${proj.items.length} baris dibekukan`,
      amount: proj.subtotal,
      reason: input.force && proj.untariffedCount > 0
        ? `Dipaksa: ${proj.untariffedCount} item belum bertarif`
        : null,
      meta: { diff: [{ field: "Status", before: "Draft", after: "Final" }] },
    });
  });

  return getInvoiceState(kunjunganId);
}

/**
 * Batalkan finalisasi (Final → Draft). Buang snapshot InvoiceItem → charge kembali proyeksi hidup.
 * Gate billing.invoice:update; `alasan` wajib (deliberasi + intent audit). Pembayaran DIPERTAHANKAN.
 */
async function reopenInvoice(
  kunjunganId: string, input: InvoiceReopenInput, actor: Actor,
): Promise<InvoiceStateDTO> {
  const invoice = await invoiceDal.findByKunjungan(kunjunganId);
  if (!invoice) throw Errors.notFound("Invoice tidak ditemukan untuk kunjungan ini");
  if (invoice.status !== "Final") throw Errors.forbiddenState("Tagihan belum difinalisasi");
  const nama = await resolveActorNama(actor); // pastikan actor valid + stempel audit

  await transaction(async (tx) => {
    const count = await invoiceDal.setDraft(invoice.id, input.expectedVersion, tx);
    if (count === 0) throw Errors.conflictVersion("Invoice telah diubah — muat ulang lalu coba lagi");
    await invoiceItemDal.deleteByInvoice(invoice.id, tx);
    await catatAudit(tx, invoice.id, kunjunganId, actor, nama, {
      action: "invoice.reopen",
      summary: "Finalisasi dibatalkan · charge kembali proyeksi",
      reason: input.alasan,
      meta: { diff: [{ field: "Status", before: "Final", after: "Draft" }] },
    });
  });

  return getInvoiceState(kunjunganId);
}

/**
 * Set penyesuaian per-baris charge (diskon Rp/pct atau void). Charge = proyeksi → overlay disimpan
 * di billing.ItemAdjustment (upsert per sourceRef). `reduksi` di-snapshot dari gross baris (dipakai
 * seragam detail & board). Diblokir saat Final. Gate billing.invoice:update.
 */
async function setItemAdjustment(
  kunjunganId: string, input: ItemAdjustmentInput, actor: Actor,
): Promise<InvoiceStateDTO> {
  const proj = await billingProjectionService.projectByKunjungan(kunjunganId); // 404 + baris
  const line = proj.items.find((i) => i.sourceRef === input.sourceRef);
  if (!line) throw Errors.validation("Baris tagihan tidak ditemukan");
  const gross = line.qty * line.hargaSatuan;
  if (gross <= 0) throw Errors.validation("Baris belum bertarif — tak dapat didiskon/void");

  const nama = await resolveActorNama(actor);
  const invoice = await resolveInvoice(kunjunganId, nama, actor);
  const isVoid = input.jenis === "void";
  const reduksi = computeReduksi(input.jenis, input.mode ?? null, input.nilai ?? 0, gross);

  await transaction(async (tx) => {
    await pastikanMasihDraft(invoice.id, tx);
    await itemAdjustmentDal.upsert(invoice.id, input.sourceRef, {
      jenis: input.jenis,
      mode: isVoid ? null : (input.mode ?? null),
      nilai: isVoid ? 0 : (input.nilai ?? 0),
      reduksi,
      alasan: input.alasan ?? null,
      actorNama: nama,
      actorUserId: actor.userId,
    }, tx);
    await catatAudit(tx, invoice.id, kunjunganId, actor, nama, {
      action: isVoid ? "item.void" : "item.diskon",
      summary: isVoid ? `Void baris: ${line.nama}` : `Diskon baris: ${line.nama}`,
      amount: reduksi,
      reason: input.alasan ?? null,
      meta: { target: { type: "item", id: input.sourceRef, label: line.nama } },
    });
  });
  return getInvoiceState(kunjunganId);
}

/** Hapus penyesuaian per-baris (kembalikan gross). Diblokir saat Final. Gate billing.invoice:update. */
async function removeItemAdjustment(
  kunjunganId: string, sourceRef: string, actor: Actor,
): Promise<InvoiceStateDTO> {
  const invoice = await invoiceDal.findByKunjungan(kunjunganId);
  if (!invoice) throw Errors.notFound("Invoice tidak ditemukan untuk kunjungan ini");
  const nama = await resolveActorNama(actor);

  await transaction(async (tx) => {
    await pastikanMasihDraft(invoice.id, tx);
    const existing = await itemAdjustmentDal.findBySourceRef(invoice.id, sourceRef, tx);
    if (!existing) throw Errors.notFound("Penyesuaian baris tidak ditemukan");
    await itemAdjustmentDal.deleteBySourceRef(invoice.id, sourceRef, tx);
    await catatAudit(tx, invoice.id, kunjunganId, actor, nama, {
      action: existing.jenis === "void" ? "item.unvoid" : "item.diskon.hapus",
      summary: existing.jenis === "void" ? "Void baris dipulihkan" : "Diskon baris dihapus",
      amount: existing.reduksi,   // nilai yang dikembalikan ke tagihan
      meta: { target: { type: "item", id: sourceRef } },
    });
  });
  return getInvoiceState(kunjunganId);
}

/** Riwayat audit 1 kunjungan (read) — timeline mutasi finansial invoice. */
async function listAudit(kunjunganId: string): Promise<AuditEventDTO[]> {
  const rows = await auditLogDal.listByKunjungan(kunjunganId);
  return rows.map(toAuditDTO);
}

/** Daftar pembayaran 1 kunjungan (read). */
async function listPayments(kunjunganId: string): Promise<PaymentDTO[]> {
  const invoice = await invoiceDal.findByKunjungan(kunjunganId);
  if (!invoice) return [];
  const payments = await paymentDal.listByInvoice(invoice.id);
  return susunPembayaran(payments);
}

/** Pembayaran terbaru (feed Kasir) — non-void, opsional per shift; pasien di-resolve dari header. */
async function listRecentPayments(shiftId: string | undefined, limit: number): Promise<RecentPaymentDTO[]> {
  const rows = await billingReadDal.listRecentPaymentRows(shiftId, limit);
  if (rows.length === 0) return [];
  const headers = await billingReadDal.findKunjunganHeaders([...new Set(rows.map((r) => r.kunjunganId))]);
  const byKid = new Map(headers.map((h) => [h.id, h]));
  return rows.map((r) => {
    const h = byKid.get(r.kunjunganId);
    return {
      id: r.id,
      noKwitansi: r.noKwitansi,
      metode: r.metode,
      kategori: r.kategori,
      nominal: r.nominal,
      kasir: r.kasir,
      source: r.source,
      bank: r.bank,
      noRef: r.noRef,
      catatan: r.catatan,
      voided: r.voided,
      tanggalISO: r.createdAt.toISOString(),
      kunjunganId: r.kunjunganId,
      noInvoice: r.noInvoice,
      noKunjungan: h?.noKunjungan ?? "",
      pasienNama: h?.pasien.nama ?? "—",
      pasienRM: h?.pasien.noRm ?? "",
    };
  });
}

const METODE_KEYS = ["Tunai", "Transfer", "QRIS", "EDC", "Voucher"] as const;

/** Ringkasan pembayaran (Dashboard Kasir) — per shift dan/atau tanggal. */
async function paymentSummary(shiftId: string | undefined, date: string | undefined): Promise<PaymentSummaryDTO> {
  const rows = await billingReadDal.aggregatePaymentSummary({
    shiftId,
    dari: (date && rsStartOfDay(date)) || undefined,
    sampai: (date && rsEndOfDay(date)) || undefined,
  });
  const byMetode = { Tunai: 0, Transfer: 0, QRIS: 0, EDC: 0, Voucher: 0 };
  let totalMasuk = 0, totalRefund = 0, totalTransaksi = 0;
  for (const r of rows) {
    const masuk = Number(r.masuk), refund = Number(r.refund), trx = Number(r.trx);
    if ((METODE_KEYS as readonly string[]).includes(r.metode)) {
      byMetode[r.metode as (typeof METODE_KEYS)[number]] = masuk;
    }
    totalMasuk += masuk;
    totalRefund += refund;
    totalTransaksi += trx;
  }
  return { byMetode, totalMasuk, totalRefund, totalTransaksi };
}

export const billingInvoiceService = {
  getInvoiceState, getRingkas, recordPayment, setAdjustment, setItemAdjustment, removeItemAdjustment,
  finalizeInvoice, reopenInvoice, voidPayment, listPayments, listAudit, listRecentPayments, paymentSummary,
};
