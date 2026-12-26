import type { Actor } from "@/lib/auth/actor";
import { susunKoreksi } from "@/lib/billing/notaKoreksi";
import { petaObatDitagih } from "@/lib/dal/billing/billingReadDal";
import * as invoiceDal from "@/lib/dal/billing/invoiceDal";
import * as notaDal from "@/lib/dal/billing/notaKoreksiDal";
import { jumlahDiterima } from "@/lib/dal/billing/paymentDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { NotaKoreksiDTO, NotaTerbitDTO } from "@/lib/schemas/billing/notaKoreksi";
import { catatAudit } from "./catatAudit";
import { nomorDokumen } from "./nomorDokumen";
import { nilaiBersih, rincianFinal } from "./rincianTagihan";

const ALASAN = "Obat dikembalikan pasien dan sudah diterima Farmasi";

export interface ObatDikreditkan {
  resepOrderId: string;
  resepItemId: string;
  jumlah: number;
}

interface PengembalianDiterima {
  kunjunganId: string;
  pengembalianId: string;
  obat: readonly ObatDikreditkan[];
}

const toDTO = ({ id, nomor, alasan, total, dibuatOleh, createdAt, items }: notaDal.NotaKoreksiEntity): NotaKoreksiDTO => ({
  id,
  nomor,
  alasan,
  total,
  dibuatOleh,
  dibuatPada: createdAt.toISOString(),
  items: items.map(({ id: itemId, nama, kategori, qty, satuan, nilai }) => ({ id: itemId, nama, kategori, qty, satuan, nilai })),
});

export async function listKoreksi(invoice: invoiceDal.InvoiceEntity | null): Promise<NotaKoreksiDTO[]> {
  if (!invoice?.finalizedAt || invoice.totalKoreksi === 0) return [];
  return (await notaDal.listBerlaku(invoice.id, invoice.finalizedAt)).map(toDTO);
}

function jumlahDikoreksi(nota: readonly notaDal.NotaKoreksiEntity[]): Map<string, number> {
  const peta = new Map<string, number>();
  for (const { sourceRef, qty } of nota.flatMap((n) => n.items)) peta.set(sourceRef, (peta.get(sourceRef) ?? 0) + qty);
  return peta;
}

export async function koreksiPengembalian(
  { kunjunganId, pengembalianId, obat }: PengembalianDiterima, petugas: string, actor: Actor, tx: Tx,
): Promise<NotaTerbitDTO | null> {
  if (obat.length === 0) return null;
  const invoice = await invoiceDal.kunciFinal(kunjunganId, tx);
  if (!invoice) throw Errors.conflict("Tagihan pasien ini baru saja dibuka lagi oleh Kasir. Kirim sekali lagi");
  const { id: invoiceId, finalizedAt, totalFinal, totalKoreksi } = invoice;

  const [{ items, subtotal }, nota, ditagih, diterima] = await Promise.all([
    rincianFinal(invoiceId, tx),
    notaDal.listBerlaku(invoiceId, finalizedAt, tx),
    petaObatDitagih(kunjunganId, tx),
    jumlahDiterima(kunjunganId, tx),
  ]);
  const dikoreksi = jumlahDikoreksi(nota);
  const baris = susunKoreksi(
    items.map((item) => ({
      sourceRef: item.sourceRef, nama: item.nama, kategori: item.kategori, satuan: item.satuan, qty: item.qty, bersih: nilaiBersih(item),
    })),
    obat.map(({ resepOrderId, resepItemId, jumlah }) => {
      const sourceRef = `resep:${resepOrderId}:${resepItemId}`;
      return { sourceRef, jumlah, masihDitagih: ditagih.get(resepItemId) ?? 0, sudahDikoreksi: dikoreksi.get(sourceRef) ?? 0 };
    }),
    { subtotal, penyesuaian: invoice, sisa: totalFinal - totalKoreksi },
  );
  const total = baris.reduce((jumlah, { nilai }) => jumlah + nilai, 0);
  if (total === 0) return null;

  const nomor = await nomorDokumen("NK", tx);
  await notaDal.create({
    nomor, invoiceId, kunjunganId, finalisasiAt: finalizedAt, sumber: "Pengembalian", sumberId: pengembalianId, alasan: ALASAN, total,
    dibuatOleh: petugas, authorUserId: actor.userId, items: baris,
  }, tx);
  await invoiceDal.tambahKoreksi(invoiceId, total, tx);
  const sebelum = totalFinal - totalKoreksi;
  await catatAudit(tx, invoiceId, kunjunganId, actor, petugas, {
    action: "invoice.koreksi",
    summary: `Nota koreksi ${nomor}`,
    amount: total,
    reason: ALASAN,
    meta: {
      diff: [{ field: "Total tagihan", before: sebelum, after: sebelum - total, isMoney: true }],
      target: { type: "invoice", id: invoiceId, label: nomor },
    },
  });
  return { nomor, total, lebihBayar: Math.max(0, diterima - (sebelum - total)) };
}
