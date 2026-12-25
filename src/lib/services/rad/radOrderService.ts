// radOrderService — tab Order Radiologi (order pemeriksaan rad per kunjungan → Radiologi). Create order
// (header + items, append-only) + list per kunjungan + worklist Rad (lintas-kunjungan) + receive/cancel.

import * as defaultDal from "@/lib/dal/rad/radOrderDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { radRoster, assertActorAssignedToRad } from "@/lib/services/rad/radAssignment";
import { resolveActorNama } from "@/lib/services/actorName";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { simpanOrder } from "@/lib/services/order/simpanOrder";
import { katalogOrderService } from "@/lib/services/tarif/katalogOrderService";
import { toAcuan } from "@/lib/services/rad/radAcuan";
import { acsnScope, formatAcsn } from "@/lib/services/rad/acsn";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { systemClock, type Clock } from "@/lib/core/clock";
import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type {
  RadOrderInput, RadOrderDTO, RadOrderItemDTO, RadOrderWorklistDTO, RadWorklistQuery, RadPetugasDTO,
  RadAkuisisiRingkasDTO, RadHasilRingkasDTO, RadVerifikasiDTO, RadOrderDetailDTO,
  VerifikasiIdentitasInput, PenandaIdentitas,
} from "@/lib/schemas/rad/radOrder";
import type { RadOrderEntity, RadOrderWorklistEntity } from "@/lib/dal/rad/radOrderDal";

type Dal = typeof defaultDal;
type ItemEntity = RadOrderEntity["items"][number];

function toItemDTO(i: ItemEntity): RadOrderItemDTO {
  return {
    id: i.id,
    radCatalogId: i.radCatalogId ?? null,
    kode: i.kode,
    nama: i.nama,
    modalitas: i.modalitas,
    region: i.region,
    waktuTunggu: i.waktuTunggu ?? null,
    persiapan: i.persiapan ?? null,
    harga: i.harga ?? null,
    acsn: i.acsn ?? null,
  };
}

function toVerifikasi(o: RadOrderEntity): RadVerifikasiDTO | null {
  if (!o.verifikasiAt) return null;
  return {
    at: o.verifikasiAt.toISOString(),
    oleh: o.verifikasiOleh ?? "",
    penanda: o.verifikasiPenanda as PenandaIdentitas[],
  };
}

function toDTO(o: RadOrderEntity): RadOrderDTO {
  return {
    id: o.id,
    kunjunganId: o.kunjunganId,
    radKode: o.radKode ?? null,
    radNama: o.radNama,
    catatan: o.catatan ?? null,
    prioritas: o.prioritas,
    status: o.status,
    penulis: o.penulis,
    penulisKontak: o.penulisKontak ?? null,
    verifikasi: toVerifikasi(o),
    items: o.items.map(toItemDTO),
    createdAt: o.createdAt.toISOString(),
  };
}

/** enum KunjunganUnit → label FE worklist Rad (selaras labOrderService). */
const UNIT_FE_LABEL: Record<string, string> = { IGD: "IGD", RawatJalan: "Rawat Jalan", RawatInap: "Rawat Inap" };
function unitToFe(unit: string): string {
  return UNIT_FE_LABEL[unit] ?? unit;
}

function toAkuisisiRingkas(o: RadOrderWorklistEntity): RadAkuisisiRingkasDTO | null {
  const a = o.akuisisi[0];
  if (!a) return null;
  // radiografer JSONB (RadiograferRef[]) → nama saja.
  const radiografer = (Array.isArray(a.radiografer) ? (a.radiografer as unknown[]) : [])
    .map((r) => (r && typeof r === "object" ? (r as { nama?: unknown }).nama : null))
    .filter((n): n is string => typeof n === "string" && n.trim() !== "");
  return { at: a.createdAt.toISOString(), radiografer };
}

function toHasilRingkas(o: RadOrderWorklistEntity): RadHasilRingkasDTO | null {
  const r = o.results[0];
  if (!r) return null;
  const temuan = (Array.isArray(r.criticalNotifs) ? (r.criticalNotifs as unknown[]) : [])
    .filter((f): f is { confirmed?: unknown } => !!f && typeof f === "object");
  return {
    at: r.createdAt.toISOString(),
    radiolog: r.radiolog,
    validatedAt: r.validatedAt ? r.validatedAt.toISOString() : null,
    kritis: temuan.length,
    kritisBelumKonfirmasi: temuan.filter((f) => f.confirmed !== true).length,
  };
}

function toWorklistDTO(o: RadOrderWorklistEntity, dpjp: string | null): RadOrderWorklistDTO {
  return {
    ...toDTO(o),
    dpjp,
    akuisisi: toAkuisisiRingkas(o),
    hasil: toHasilRingkas(o),
    noOrder: o.kunjungan.noKunjungan,
    noRM: o.kunjungan.pasien.noRm,
    namaPasien: o.kunjungan.pasien.nama,
    tanggalLahir: o.kunjungan.pasien.tanggalLahir ? o.kunjungan.pasien.tanggalLahir.toISOString() : null,
    gender: o.kunjungan.pasien.gender as "L" | "P",
    unit: unitToFe(o.kunjungan.unit),
  };
}

export function makeRadOrderService(deps: { dal?: Dal; clock?: Clock } = {}) {
  const dal = deps.dal ?? defaultDal;
  const clock = deps.clock ?? systemClock;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function list(kunjunganId: string, _actor: Actor): Promise<RadOrderDTO[]> {
    await assertKunjungan(kunjunganId);
    const rows = await dal.listByKunjungan(kunjunganId);
    return rows.map(toDTO);
  }

  async function create(
    kunjunganId: string,
    input: RadOrderInput,
    actor: Actor,
    permintaanId?: string,
  ): Promise<RadOrderDTO> {
    const k = await assertKunjungan(kunjunganId);
    if (input.items.length === 0) throw Errors.validation("Order minimal berisi 1 pemeriksaan");
    // RJ/Poli → langsung worklist (resepsi = antrean fisik). IGD/RI → "Menunggu" (perlu diterima Rad dulu).
    const statusAwal = k.unit === "RawatJalan" ? "Diterima" : "Menunggu";
    const [penulis, pemeriksaan] = await Promise.all([
      resolveActorNama(actor),
      katalogOrderService.rad(k, input.items.map((it) => it.radCatalogId)),
    ]);
    const baris = input.items.map((it) => {
      const asli = pemeriksaan(it.radCatalogId, it.nama);
      return {
        radCatalogId: it.radCatalogId ?? null,
        kode: asli?.kode ?? it.kode,
        nama: asli?.nama ?? it.nama,
        modalitas: asli?.modalitas ?? it.modalitas,
        region: asli?.region ?? it.region,
        waktuTunggu: it.waktuTunggu ?? null,
        persiapan: it.persiapan ?? null,
        harga: asli?.tarif?.harga ?? null,
      };
    });
    // ACSN per pemeriksaan (1 ServiceRequest per item) — counter harian WIB, atomik bersama order.
    const simpan = () => transaction(async (tx) => {
      const scope = acsnScope(new Date());
      const items: defaultDal.CreateRadItemData[] = [];
      for (const it of baris) items.push({ ...it, acsn: formatAcsn(scope, await dal.nextAcsnSeq(scope, tx)) });
      return dal.create({
        id: permintaanId,
        kunjunganId,
        radKode: input.radKode ?? null,
        radNama: input.radNama,
        catatan: input.catatan ?? null,
        prioritas: input.prioritas,
        status: statusAwal,
        penulis,
        penulisKontak: input.penulisKontak ?? null,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
        items,
      }, tx);
    });
    return toDTO(await simpanOrder(simpan, dal.findById, { permintaanId, kunjunganId, actor }));
  }

  async function denganDpjp(rows: RadOrderWorklistEntity[]): Promise<RadOrderWorklistDTO[]> {
    const dpjp = await muatNamaDpjp(rows.map((o) => o.kunjungan.dpjpId));
    return rows.map((o) => toWorklistDTO(o, dpjp(o.kunjungan.dpjpId)));
  }

  async function listForRad(query: RadWorklistQuery, _actor: Actor): Promise<RadOrderWorklistDTO[]> {
    // aktif=1 → order berjalan + yang berakhir sejak awal hari ini (zona RS).
    const selesaiSejak = query.aktif ? rsStartOfDay(rsDayKey(clock.now())) ?? undefined : undefined;
    const rows = await dal.listForRad({ radKode: query.radKode, status: query.status, noRM: query.noRM, selesaiSejak });
    return denganDpjp(rows);
  }

  /** Acuan Katalog Radiologi per pemeriksaan (kerangka laporan, kontras, persiapan, DRL). */
  async function acuanFor(items: ItemEntity[]) {
    const ids = [...new Set(items.map((i) => i.radCatalogId).filter((x): x is string => !!x))];
    if (ids.length === 0) return [];
    const katalog = new Map((await dal.listAcuan(ids)).map((k) => [k.id, k]));
    return items.flatMap((i) => {
      const k = i.radCatalogId ? katalog.get(i.radCatalogId) : undefined;
      return k ? [toAcuan(i.id, i.nama, k)] : [];
    });
  }

  /** Detail satu order utk halaman Rad. Lintas-kunjungan. */
  async function getRadOne(radId: string, _actor: Actor): Promise<RadOrderDetailDTO> {
    const row = await dal.findByIdWithKunjungan(radId);
    if (!row) throw Errors.notFound("Order radiologi tidak ditemukan");
    const [[order], acuan] = await Promise.all([denganDpjp([row]), acuanFor(row.items)]);
    return { ...order, acuan };
  }

  /** Terima order (Rad) — non-Poli "Menunggu" → "Diterima" → masuk worklist. Lintas-kunjungan
   *  (penunjang berdiri-sendiri, bukan careUnit). RBAC di route() + ABAC SDM Assignment: penerima
   *  HARUS ter-assign ke Radiologi (superuser/global bypass). Guard atomik: hanya status "Menunggu". */
  async function receive(radId: string, actor: Actor): Promise<RadOrderDTO> {
    const order = await dal.findById(radId);
    if (!order || order.deletedAt) throw Errors.notFound("Order radiologi tidak ditemukan");
    if (order.status !== "Menunggu") throw Errors.conflict("Order sudah diterima / diproses Rad");
    await assertActorAssignedToRad(actor, order.radKode);
    const n = await dal.receive(radId);
    if (n === 0) throw Errors.conflict("Order sudah diterima / diproses Rad");
    const fresh = await dal.findById(radId);
    return toDTO(fresh!);
  }

  /** Verifikasi identitas pasien (SKP 1) sebelum pemeriksaan — stamp SEKALI (nama akun login + penanda
   *  yang dicocokkan). Order "Menunggu" sekaligus diterima. ABAC SDM Assignment seperti receive. */
  async function verifikasiIdentitas(radId: string, input: VerifikasiIdentitasInput, actor: Actor): Promise<RadOrderDTO> {
    const order = await dal.findById(radId);
    if (!order || order.deletedAt) throw Errors.notFound("Order radiologi tidak ditemukan");
    if (order.verifikasiAt) throw Errors.conflict("Identitas pasien sudah diverifikasi — muat ulang halaman");
    if (!["Menunggu", "Diterima", "Diperiksa"].includes(order.status)) {
      throw Errors.conflict("Order sudah selesai atau dibatalkan");
    }
    await assertActorAssignedToRad(actor, order.radKode);
    const n = await dal.stampVerifikasi(radId, order.status, {
      at: clock.now(),
      oleh: await resolveActorNama(actor),
      pegawaiId: actor.pegawaiId,
      penanda: input.penanda,
    });
    if (n === 0) throw Errors.conflict("Status order berubah — muat ulang halaman");
    const fresh = await dal.findById(radId);
    return toDTO(fresh!);
  }

  /**
   * Roster petugas Rad utk satu order — pegawai aktif yang DITUGASKAN (SDM Assignment) ke
   * Location Radiologi. Dipakai FE: cek penerima/radiografer/radiolog sudah ter-assign, serta
   * sumber dropdown validator. Order ber-radKode → ruangan spesifik; kosong → semua Location Radiologi.
   */
  async function listPetugas(radId: string, _actor: Actor): Promise<RadPetugasDTO[]> {
    const order = await dal.findById(radId);
    if (!order || order.deletedAt) throw Errors.notFound("Order radiologi tidak ditemukan");
    return radRoster(order.radKode);
  }

  /** Batalkan order rad (retraksi DPJP) — hanya saat "Menunggu" (Rad belum menerima).
   *  status → Dibatalkan (tetap terlihat di rekam medis sbg audit, hilang dari worklist Rad). */
  async function cancel(kunjunganId: string, radId: string, _actor: Actor): Promise<RadOrderDTO> {
    await assertKunjungan(kunjunganId);
    const order = await dal.findById(radId);
    if (!order || order.kunjunganId !== kunjunganId || order.deletedAt) throw Errors.notFound("Order radiologi tidak ditemukan");
    if (order.status !== "Menunggu") throw Errors.conflict("Hanya order yang belum diterima Rad yang dapat dibatalkan");
    const n = await dal.cancel(radId, kunjunganId);
    if (n === 0) throw Errors.conflict("Order sudah diproses Rad — tak bisa dibatalkan");
    const fresh = await dal.findById(radId);
    return toDTO(fresh!);
  }

  return { list, create, listForRad, getRadOne, receive, verifikasiIdentitas, listPetugas, cancel };
}

export const radOrderService = makeRadOrderService();
