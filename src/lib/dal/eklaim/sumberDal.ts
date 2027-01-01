// sumberDal — baca data SUMBER klaim dari schema lain (bpjs/encounter/pendaftaran/medicalrecord/fhir/master).
// Read-only, tanpa aturan bisnis: penyusunan episode (C-D08), kesiapan, dan payload ada di Service.
// Semua kueri batch per daftar kunjungan (hindari N+1 di daftar kandidat).

import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

const BPJS = ["BPJS_Non_PBI", "BPJS_PBI"] as const;

export const kunjunganSelect = {
  id: true,
  unit: true,
  status: true,
  noKunjungan: true,
  waktuKunjungan: true,
  selesaiAt: true,
  lockedAt: true,
  dpjpId: true,
  ruanganId: true,
  kelas: true,
  kelasHak: true,
  titipan: true,
  asalMasuk: true,
  caraDatang: true,
  caraMasuk: true,
  penjaminTipe: true,
  patientId: true,
  updatedAt: true,
  pasien: {
    select: {
      id: true,
      noRm: true,
      nama: true,
      gelarDepan: true,
      gelarBelakang: true,
      gender: true,
      tanggalLahir: true,
      idSatusehat: true,
      updatedAt: true,
    },
  },
  penjamin: { select: { tipe: true, nomorEnc: true, kelas: true } },
  rujukan: { select: { asalRujukan: true } },
} satisfies Prisma.KunjunganSelect;

export const sepSelect = {
  id: true,
  kunjunganId: true,
  noSep: true,
  noKartu: true,
  tglSep: true,
  jnsPelayanan: true,
  klsRawatHak: true,
  naikKelas: true,
  klsRawatNaik: true,
  pembiayaan: true,
  poliEksekutif: true,
  cob: true,
  updatedAt: true,
  kunjungan: { select: kunjunganSelect },
} satisfies Prisma.SEPSelect;

export type KunjunganSumber = Prisma.KunjunganGetPayload<{ select: typeof kunjunganSelect }>;
export type SepSumber = Prisma.SEPGetPayload<{ select: typeof sepSelect }>;

/** Filter SEP yang bisa diklaim: Terbit, ber-nomor, kunjungan hidup ber-penjamin BPJS. */
function whereSepKlaim(extra: Prisma.KunjunganWhereInput = {}): Prisma.SEPWhereInput {
  return {
    status: "Terbit",
    noSep: { not: null },
    deletedAt: null,
    kunjungan: { deletedAt: null, status: { not: "Cancelled" }, penjaminTipe: { in: [...BPJS] }, ...extra },
  };
}

/** SEP terbit terbaru (kandidat klaim). `q` = nama pasien / No. RM / No. SEP. */
export function listSepTerbit(opts: { q?: string; limit: number }) {
  const q = opts.q?.trim();
  return db().sEP.findMany({
    where: {
      ...whereSepKlaim(),
      ...(q
        ? {
            OR: [
              { noSep: { contains: q } },
              { kunjungan: { pasien: { nama: { contains: q, mode: "insensitive" } } } },
              { kunjungan: { pasien: { noRm: { contains: q } } } },
            ],
          }
        : {}),
    },
    orderBy: [{ tglSep: "desc" }, { createdAt: "desc" }],
    take: opts.limit,
    select: sepSelect,
  });
}

/** Kelonggaran superset periode (IGD sebelum RI, disposisi vs selesai beda hari). */
const LONGGAR_MS = 3 * 86_400_000;

/**
 * SUPERSET kunjungan yang tanggal acuan bulan layanannya (disposisi terbaru → selesai → masuk, lihat
 * episodeService.pulangDari) bisa jatuh di [dari, sampai). Service menyaring tepat dengan `tenggatDari`.
 */
function whereRentang(dari: Date, sampai: Date): Prisma.KunjunganWhereInput {
  const lo = new Date(dari.getTime() - LONGGAR_MS);
  return {
    waktuKunjungan: { lt: new Date(sampai.getTime() + LONGGAR_MS) },
    OR: [
      { selesaiAt: { gte: lo } },
      { disposisiRiwayat: { some: { deletedAt: null, waktuKeluar: { gte: lo } } } },
      { selesaiAt: null, waktuKunjungan: { gte: lo } },
    ],
  };
}

/** SEP terbit untuk satu periode (superset bulan layanan) — kandidat klaim per bulan. */
export function listSepTerbitRentang(opts: { dari: Date; sampai: Date; q?: string; limit: number }) {
  const q = opts.q?.trim();
  return db().sEP.findMany({
    where: {
      ...whereSepKlaim(whereRentang(opts.dari, opts.sampai)),
      ...(q
        ? {
            OR: [
              { noSep: { contains: q } },
              { kunjungan: { pasien: { nama: { contains: q, mode: "insensitive" } } } },
              { kunjungan: { pasien: { noRm: { contains: q } } } },
            ],
          }
        : {}),
    },
    orderBy: [{ tglSep: "desc" }, { createdAt: "desc" }],
    take: opts.limit,
    select: sepSelect,
  });
}

const kunjunganRingkasSelect = { id: true, unit: true, status: true, waktuKunjungan: true, selesaiAt: true } satisfies Prisma.KunjunganSelect;
export type KunjunganRingkas = Prisma.KunjunganGetPayload<{ select: typeof kunjunganRingkasSelect }>;

/** Versi ramping untuk ringkasan periode (hanya yang dibutuhkan susun episode + tanggal acuan). */
export function listSepRingkasRentang(opts: { dari: Date; sampai: Date; limit: number }) {
  return db().sEP.findMany({
    where: whereSepKlaim(whereRentang(opts.dari, opts.sampai)),
    take: opts.limit,
    select: { kunjunganId: true, kunjungan: { select: kunjunganRingkasSelect } },
  });
}

export function findKunjunganRingkasByIds(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([] as KunjunganRingkas[]);
  return db().kunjungan.findMany({ where: { id: { in: ids }, deletedAt: null }, select: kunjunganRingkasSelect });
}

export function findSepByNoSep(noSep: string) {
  return db().sEP.findFirst({ where: { ...whereSepKlaim(), noSep }, select: sepSelect });
}

export function findSepByKunjunganIds(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([] as SepSumber[]);
  return db().sEP.findMany({ where: { ...whereSepKlaim(), kunjunganId: { in: ids } }, select: sepSelect });
}

/** SEP kunjungan utama klaim yang SUDAH ada — tanpa filter status (SEP bisa berubah sesudah klaim dibuat). */
export function findSepKlaimByKunjunganIds(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([] as SepSumber[]);
  return db().sEP.findMany({ where: { kunjunganId: { in: ids } }, select: sepSelect });
}

export function findKunjunganByIds(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([] as KunjunganSumber[]);
  return db().kunjungan.findMany({ where: { id: { in: ids }, deletedAt: null }, select: kunjunganSelect });
}

/** Tautan IGD → rawat inap lewat SPRI yang sudah dikonsumsi (C-D08). */
export function listSpriDikonsumsi(opts: { riKunjunganIds?: string[]; asalKunjunganIds?: string[] }) {
  const or: Prisma.SpriWhereInput[] = [];
  if (opts.riKunjunganIds?.length) or.push({ riKunjunganId: { in: opts.riKunjunganIds } });
  if (opts.asalKunjunganIds?.length) or.push({ kunjunganId: { in: opts.asalKunjunganIds } });
  if (or.length === 0) return Promise.resolve([] as { kunjunganId: string; riKunjunganId: string | null }[]);
  return db().spri.findMany({
    where: { status: "Dikonsumsi", deletedAt: null, riKunjunganId: { not: null }, OR: or },
    select: { kunjunganId: true, riKunjunganId: true },
  });
}

/** Disposisi hidup, terbaru dulu (Service mengambil yang pertama per kunjungan). */
export function listDisposisi(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().disposisi.findMany({
    where: { kunjunganId: { in: ids }, deletedAt: null },
    orderBy: { waktuKeluar: "desc" },
    select: { kunjunganId: true, jenis: true, waktuKeluar: true },
  });
}

export function listDiagnosa(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().diagnosa.findMany({
    where: { kunjunganId: { in: ids }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, kunjunganId: true, kodeIcd10: true, namaDiagnosis: true, tipe: true, status: true, pemeriksa: true, createdAt: true, updatedAt: true },
  });
}

export function listProsedur(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().diagnosaProsedur.findMany({
    where: { kunjunganId: { in: ids }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, kunjunganId: true, kode: true, nama: true, pemeriksa: true, createdAt: true },
  });
}

/** Tekanan darah terakhir episode (aturan pilih menunggu PRD Q-E9 — sementara: terakhir). */
export function tdTerakhir(ids: string[]) {
  if (ids.length === 0) return Promise.resolve(null);
  return db().observation.findFirst({
    where: { kunjunganId: { in: ids }, ditarikAt: null, tdSistolik: { not: null }, tdDiastolik: { not: null } },
    orderBy: [{ waktuObservasi: "desc" }, { createdAt: "desc" }],
    select: { kunjunganId: true, tdSistolik: true, tdDiastolik: true, waktuObservasi: true },
  });
}

export function listResumeTte(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().resumeMedik.findMany({
    where: { kunjunganId: { in: ids }, tteSignedAt: { not: null } },
    select: { kunjunganId: true, tteSignedAt: true },
  });
}

/** Encounter SATUSEHAT terkirim per kunjungan (fhir.resource_map). */
export function listEncounterMap(env: string, ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().resourceMap.findMany({
    where: { env, localType: "Encounter", localId: { in: ids } },
    select: { localId: true, ihsId: true, lastSyncAt: true },
  });
}

export function listPegawaiNama(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().pegawai.findMany({
    where: { id: { in: ids } },
    select: { id: true, namaLengkap: true, gelarDepan: true, gelarBelakang: true },
  });
}

/** NIK terenkripsi pegawai (coder_nik). Didekripsi di Service, tidak pernah keluar ke klien. */
export function findPegawaiNikEnc(pegawaiId: string) {
  return db().pegawai.findFirst({ where: { id: pegawaiId, deletedAt: null }, select: { nikEnc: true } });
}

export function listLocationNama(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().location.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true } });
}

/** Kategori tindakan (snapshot) per baris tindakan — pemetaan tarif_rs (C-D03). */
export function listTindakanKategori(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().tindakanMedis.findMany({ where: { id: { in: ids } }, select: { id: true, kategori: true } });
}

/** Penanda implan BMHP per baris order BMHP — alkes vs bmhp (C-D03). */
export async function listBmhpImplan(itemIds: string[]): Promise<Map<string, boolean>> {
  if (itemIds.length === 0) return new Map();
  const items = await db().bmhpItem.findMany({ where: { id: { in: itemIds } }, select: { id: true, bmhpId: true } });
  const masterIds = [...new Set(items.map((i) => i.bmhpId).filter((x): x is string => !!x))];
  const master = masterIds.length
    ? await db().bmhp.findMany({ where: { id: { in: masterIds } }, select: { id: true, isImplan: true } })
    : [];
  const implan = new Map(master.map((m) => [m.id, m.isImplan]));
  return new Map(items.map((i) => [i.id, i.bmhpId ? implan.get(i.bmhpId) === true : false]));
}

/**
 * Kunjungan yang pernah dirawat di HCU (kelas kini HCU atau mutasi Selesai dari/ke HCU) — sasaran penanda basi
 * saat kebijakan "HCU dihitung ICU" di Konfigurasi E-Klaim berganti.
 */
export async function listKunjunganPernahHcu(tx?: Tx): Promise<string[]> {
  const rows = await db(tx).kunjungan.findMany({
    where: {
      deletedAt: null,
      OR: [{ kelas: "HCU" }, { mutasi: { some: { status: "Selesai", OR: [{ dariKelas: "HCU" }, { keKelas: "HCU" }] } } }],
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}
