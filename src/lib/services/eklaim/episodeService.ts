import "server-only";

/**
 * Episode klaim (C-D08): 1 klaim = 1 SEP. RJ / IGD pulang = 1 kunjungan; IGD lanjut rawat inap =
 * kunjungan IGD asal (lewat SPRI dikonsumsi) + kunjungan RI — SEP IGD (bila sempat terbit) tidak diklaim
 * terpisah. Modul ini menyusun episode dari SEP terbit, memuat konteks sumber secara batch, dan
 * menurunkan bagian DTO bersama (pasien, anggota episode, kesiapan, klinis).
 */

import { decryptPii } from "@/lib/crypto/pii";
import { getSatuSehatConfig } from "@/lib/fhir/server/config";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { billingProjectionService } from "@/lib/services/billing/billingProjectionService";
import * as bedAllocationDal from "@/lib/dal/bedAllocationDal";
import * as sumberDal from "@/lib/dal/eklaim/sumberDal";
import * as konfigurasiDal from "@/lib/dal/eklaim/konfigurasiDal";
import * as mutasiDal from "@/lib/dal/mutasiDal";
import * as ventilasiDal from "@/lib/dal/ventilasi/ventilasiDal";
import { akhirRawat } from "@/lib/kunjungan/akhirRawat";
import { kelompokkanMutasi, type MutasiKelas } from "@/lib/services/segmenRawat";
import { cekKodeVentilasi, ringkasVentilasi, type EpisodeVentilasi, type RingkasVentilasi } from "@/lib/services/ventilasi";
import type { KunjunganSumber, SepSumber } from "@/lib/dal/eklaim/sumberDal";
import type { BillingKunjunganRowDTO } from "@/lib/schemas/billing/projection";
import type {
  DiagnosaKlinisDTO,
  EpisodeKunjunganDTO,
  JenisRawat,
  KandidatDTO,
  KelasHak,
  KlinisKlaimDTO,
  PasienRingkasDTO,
  ProsedurKlinisDTO,
  UnitKunjungan,
} from "@/lib/schemas/eklaim/klaim";
import { hitungKesiapan, masalahIdentitas, tenggatDari, umurTahun, type FaktaKesiapan } from "./kesiapan";

export interface AnggotaEpisode {
  k: KunjunganSumber;
  peran: "utama" | "pra_admisi";
}

export interface Episode {
  sep: SepSumber;
  utama: KunjunganSumber;
  /** Urut waktu: pra-admisi (IGD) dulu, lalu utama. */
  anggota: AnggotaEpisode[];
}

const SELESAI = new Set(["Completed", "Closed", "Billed", "Claimed"]);
const TB = /^A1[5-9]/;

export const idsAnggota = (ep: Episode) => ep.anggota.map((a) => a.k.id);

/** Kunjungan minimal yang dibutuhkan penyusunan episode. */
interface KunjunganInti {
  id: string;
  unit: string;
  status: string;
}

type SpriTautan = { kunjunganId: string; riKunjunganId: string | null };

/** ID kunjungan RI & IGD dari daftar SEP (dasar kueri SPRI dikonsumsi). */
export function unitSep(seps: readonly { kunjunganId: string; kunjungan: { unit: string } }[]) {
  return {
    riIds: new Set(seps.filter((s) => s.kunjungan.unit === "RawatInap").map((s) => s.kunjunganId)),
    igdIds: new Set(seps.filter((s) => s.kunjungan.unit === "IGD").map((s) => s.kunjunganId)),
  };
}

/** Kunjungan IGD asal per kunjungan RI (tautan SPRI dikonsumsi). */
export function asalPerRiDari(spri: readonly SpriTautan[], riIds: ReadonlySet<string>): Map<string, string> {
  const m = new Map<string, string>();
  for (const s of spri) if (s.riKunjunganId && riIds.has(s.riKunjunganId)) m.set(s.riKunjunganId, s.kunjunganId);
  return m;
}

/**
 * Inti penyusunan episode (murni, generik terhadap bentuk kunjungan) — dipakai daftar kandidat (data penuh) dan
 * ringkasan periode (data ramping) supaya keduanya menghitung episode yang sama persis.
 */
export function gabungEpisode<K extends KunjunganInti, S extends { kunjunganId: string; kunjungan: K }>(
  seps: readonly S[],
  spri: readonly SpriTautan[],
  asalMap: ReadonlyMap<string, K>,
): { sep: S; utama: K; anggota: { k: K; peran: AnggotaEpisode["peran"] }[] }[] {
  const { riIds, igdIds } = unitSep(seps);
  const igdLanjut = new Set(spri.filter((s) => igdIds.has(s.kunjunganId)).map((s) => s.kunjunganId));
  const asalPerRi = asalPerRiDari(spri, riIds);
  const hasil: { sep: S; utama: K; anggota: { k: K; peran: AnggotaEpisode["peran"] }[] }[] = [];
  for (const sep of seps) {
    const k = sep.kunjungan;
    if (k.unit === "IGD" && igdLanjut.has(k.id)) continue;
    const anggota: { k: K; peran: AnggotaEpisode["peran"] }[] = [];
    const a = k.unit === "RawatInap" ? asalMap.get(asalPerRi.get(k.id) ?? "") : undefined;
    if (a && a.unit === "IGD" && a.status !== "Cancelled") anggota.push({ k: a, peran: "pra_admisi" });
    anggota.push({ k, peran: "utama" });
    hasil.push({ sep, utama: k, anggota });
  }
  return hasil;
}

/** SEP terbit → episode. SEP IGD yang lanjut dirawat (SPRI dikonsumsi) dilebur ke episode RI-nya. */
export async function susunEpisode(seps: SepSumber[]): Promise<Episode[]> {
  if (seps.length === 0) return [];
  const { riIds, igdIds } = unitSep(seps);
  const spri = await sumberDal.listSpriDikonsumsi({ riKunjunganIds: [...riIds], asalKunjunganIds: [...igdIds] });
  const asal = await sumberDal.findKunjunganByIds([...new Set(asalPerRiDari(spri, riIds).values())]);
  return gabungEpisode(seps, spri, new Map(asal.map((k) => [k.id, k])));
}

/** Episode yang memuat kunjungan `kunjunganId` (utama atau pra-admisi), atau null. */
export async function episodeDariKunjungan(kunjunganId: string): Promise<Episode | null> {
  const langsung = await sumberDal.findSepByKunjunganIds([kunjunganId]);
  let seps = langsung;
  if (seps.length === 0 || seps[0].kunjungan.unit === "IGD") {
    // Kunjungan IGD lanjut RI → klaim memakai SEP kunjungan RI.
    const spri = await sumberDal.listSpriDikonsumsi({ asalKunjunganIds: [kunjunganId] });
    const riId = spri[0]?.riKunjunganId;
    if (riId) {
      const sepRi = await sumberDal.findSepByKunjunganIds([riId]);
      if (sepRi.length) seps = sepRi;
    }
  }
  const eps = await susunEpisode(seps);
  return eps.find((e) => idsAnggota(e).includes(kunjunganId)) ?? null;
}

/**
 * Episode klaim yang SUDAH dibuat — dari anggota tercatat (`eklaim.klaim_kunjungan`), bukan disusun ulang,
 * agar klaim tetap utuh walau SPRI/SEP berubah sesudahnya. Klaim tanpa SEP/kunjungan → tidak ada di peta.
 */
export async function episodeDariKlaim(
  klaim: { id: string; kunjunganUtamaId: string; kunjungan: { kunjunganId: string; peran: string }[] }[],
): Promise<Map<string, Episode>> {
  const kids = [...new Set(klaim.flatMap((k) => [k.kunjunganUtamaId, ...k.kunjungan.map((a) => a.kunjunganId)]))];
  const [kunjungan, seps] = await Promise.all([
    sumberDal.findKunjunganByIds(kids),
    sumberDal.findSepKlaimByKunjunganIds(klaim.map((k) => k.kunjunganUtamaId)),
  ]);
  const kMap = new Map(kunjungan.map((k) => [k.id, k]));
  const sepMap = new Map(seps.map((s) => [s.kunjunganId, s]));
  const hasil = new Map<string, Episode>();
  for (const k of klaim) {
    const sep = sepMap.get(k.kunjunganUtamaId);
    const utama = kMap.get(k.kunjunganUtamaId);
    if (!sep || !utama) continue;
    const anggota: AnggotaEpisode[] = k.kunjungan
      .map((a) => ({ k: kMap.get(a.kunjunganId), peran: (a.peran === "pra_admisi" ? "pra_admisi" : "utama") as AnggotaEpisode["peran"] }))
      .filter((a): a is AnggotaEpisode => !!a.k)
      .sort((a, b) => a.k.waktuKunjungan.getTime() - b.k.waktuKunjungan.getTime());
    hasil.set(k.id, { sep, utama, anggota: anggota.length ? anggota : [{ k: utama, peran: "utama" }] });
  }
  return hasil;
}

// ── Konteks sumber (batch) ──────────────────────────────────

export interface KonteksEpisode {
  disposisi: Map<string, { jenis: string; waktuKeluar: Date }>;
  diagnosa: Awaited<ReturnType<typeof sumberDal.listDiagnosa>>;
  prosedur: Awaited<ReturnType<typeof sumberDal.listProsedur>>;
  resumeTte: Set<string>;
  encounter: Map<string, { ihsId: string; lastSyncAt: Date }>;
  pegawaiNama: Map<string, string>;
  ruanganNama: Map<string, string>;
  billing: Map<string, BillingKunjunganRowDTO>;
  /** Mutasi Selesai per kunjungan anggota — dasar segmen rawat (hari ICU, hari naik kelas, kategori akomodasi). */
  mutasi: Map<string, MutasiKelas[]>;
  akhirBedIgd: ReadonlyMap<string, Date>;
  /** Kebijakan Konfigurasi E-Klaim: hari HCU ikut dihitung hari ICU (`icu_los`) & akomodasinya `rawat_intensif`. */
  hcuIcu: boolean;
  /** Catatan ventilator per kunjungan anggota — dasar `ventilator{…}`/`ventilator_hour` + pra-cek 96.71/96.72. */
  ventilasi: Map<string, EpisodeVentilasi[]>;
}

function envFhir(): string {
  try {
    return getSatuSehatConfig().mode;
  } catch {
    return "mock";
  }
}

export async function muatKonteks(episodes: Episode[]): Promise<KonteksEpisode> {
  const ids = [...new Set(episodes.flatMap(idsAnggota))];
  const dpjpIds = [...new Set(episodes.flatMap((e) => e.anggota.map((a) => a.k.dpjpId)).filter((x): x is string => !!x))];
  const lokIds = [...new Set(episodes.flatMap((e) => e.anggota.map((a) => a.k.ruanganId)).filter((x): x is string => !!x))];
  const [disp, diagnosa, prosedur, resume, enc, pegawai, lokasi, billing, mutasi, konfigurasi, vent, akhirBedIgd] = await Promise.all([
    sumberDal.listDisposisi(ids),
    sumberDal.listDiagnosa(ids),
    sumberDal.listProsedur(ids),
    sumberDal.listResumeTte(ids),
    sumberDal.listEncounterMap(envFhir(), ids),
    sumberDal.listPegawaiNama(dpjpIds),
    sumberDal.listLocationNama(lokIds),
    billingProjectionService.listByKunjunganIds(ids),
    mutasiDal.listSelesaiByKunjunganIds(ids),
    konfigurasiDal.get(),
    ventilasiDal.listByKunjunganIds(ids),
    bedAllocationDal.listAkhirBedIgd(ids, new Date()),
  ]);
  const ventilasi = new Map<string, EpisodeVentilasi[]>();
  for (const v of vent) {
    const daftar = ventilasi.get(v.kunjunganId) ?? [];
    daftar.push({ jenis: v.jenis, mulai: v.mulaiAt, selesai: v.selesaiAt });
    ventilasi.set(v.kunjunganId, daftar);
  }
  const disposisi = new Map<string, { jenis: string; waktuKeluar: Date }>();
  for (const d of disp) if (!disposisi.has(d.kunjunganId)) disposisi.set(d.kunjunganId, { jenis: d.jenis, waktuKeluar: d.waktuKeluar });
  return {
    disposisi,
    diagnosa,
    prosedur,
    resumeTte: new Set(resume.map((r) => r.kunjunganId)),
    encounter: new Map(enc.map((e) => [e.localId, { ihsId: e.ihsId, lastSyncAt: e.lastSyncAt }])),
    pegawaiNama: new Map(pegawai.map((p) => [p.id, namaTampilPegawai(p)])),
    ruanganNama: new Map(lokasi.map((l) => [l.id, l.nama])),
    billing: new Map(billing.map((b) => [b.kunjunganId, b])),
    mutasi: kelompokkanMutasi(mutasi),
    akhirBedIgd,
    hcuIcu: konfigurasi?.hcuDihitungIcu ?? false,
    ventilasi,
  };
}

export const sampaiAkhirRawat = <T extends { id: string; selesaiAt: Date | null }>(k: T, { akhirBedIgd }: Pick<KonteksEpisode, "akhirBedIgd">): T => ({
  ...k,
  selesaiAt: akhirRawat(k.selesaiAt, akhirBedIgd.get(k.id)),
});

// ── Turunan episode ─────────────────────────────────────────

export const jenisRawatDari = (ep: Episode): JenisRawat => (ep.utama.unit === "RawatInap" ? "RI" : "RJ");

const KELAS_KUNJUNGAN: Record<string, KelasHak> = { Kelas_1: "1", Kelas_2: "2", Kelas_3: "3" };

/** RI: hak kelas peserta (SEP → penjamin → kunjungan). RJ: `1` poli eksekutif, `3` reguler (C-D02). */
export function kelasHakDari(ep: Episode): KelasHak {
  if (jenisRawatDari(ep) === "RJ") return ep.sep.poliEksekutif ? "1" : "3";
  const kandidat = [ep.sep.klsRawatHak, ep.utama.penjamin?.kelas, ep.utama.kelasHak ? KELAS_KUNJUNGAN[ep.utama.kelasHak] : null];
  const v = kandidat.find((x) => x === "1" || x === "2" || x === "3");
  return (v as KelasHak | undefined) ?? "3";
}

/** No. kartu JKN asli (didekripsi dari penjamin; fallback snapshot SEP). Server-only. */
export function noKartuDari(ep: Episode): string {
  const enc = ep.utama.penjamin?.nomorEnc;
  if (enc) {
    try {
      return decryptPii(enc);
    } catch {
      /* fallback snapshot */
    }
  }
  return ep.sep.noKartu;
}

export function masukDari(ep: Episode): Date {
  return ep.anggota[0].k.waktuKunjungan;
}

/** Tanggal pulang = disposisi terbaru kunjungan utama, fallback `selesaiAt`. */
export function pulangDari(ep: Episode, ctx: KonteksEpisode): Date | null {
  return ctx.disposisi.get(ep.utama.id)?.waktuKeluar ?? ep.utama.selesaiAt ?? null;
}

/** Acuan periode (bulan layanan) yang disimpan di klaim = tanggal pulang, masuk bila belum pulang. */
export function acuanPeriode(ep: Episode, ctx: KonteksEpisode): Date {
  return pulangDari(ep, ctx) ?? masukDari(ep);
}

export function dpjpDari(ep: Episode, ctx: KonteksEpisode): string | null {
  return ep.utama.dpjpId ? (ctx.pegawaiNama.get(ep.utama.dpjpId) ?? null) : null;
}

const mask = (s: string) => (s.length > 8 ? `${s.slice(0, 4)}•••••${s.slice(-4)}` : "•••••");

export function pasienDari(ep: Episode): PasienRingkasDTO {
  const p = ep.utama.pasien;
  const nama = [p.gelarDepan, p.nama].filter(Boolean).join(" ") + (p.gelarBelakang ? `, ${p.gelarBelakang}` : "");
  const tgl = p.tanggalLahir;
  return {
    id: p.id,
    nama,
    noRm: p.noRm,
    gender: p.gender === "P" ? "P" : "L",
    tanggalLahir: tgl
      ? `${tgl.getUTCFullYear()}-${String(tgl.getUTCMonth() + 1).padStart(2, "0")}-${String(tgl.getUTCDate()).padStart(2, "0")}`
      : null,
    umurTahun: umurTahun(tgl),
    noKartuMasked: mask(noKartuDari(ep)),
  };
}

const RUANG_UNIT: Record<UnitKunjungan, string> = { IGD: "IGD", RawatJalan: "Rawat Jalan", RawatInap: "Rawat Inap" };

export function episodeDto(ep: Episode, ctx: KonteksEpisode): EpisodeKunjunganDTO[] {
  const pulang = pulangDari(ep, ctx);
  return ep.anggota.map((a, i) => {
    const berikut = ep.anggota[i + 1]?.k.waktuKunjungan ?? null;
    const keluar = a.peran === "utama" ? pulang : (ctx.disposisi.get(a.k.id)?.waktuKeluar ?? berikut);
    const enc = ctx.encounter.get(a.k.id);
    return {
      kunjunganId: a.k.id,
      unit: a.k.unit as UnitKunjungan,
      peran: a.peran,
      masukAt: a.k.waktuKunjungan.toISOString(),
      keluarAt: keluar?.toISOString() ?? null,
      ruangan: (a.k.ruanganId && ctx.ruanganNama.get(a.k.ruanganId)) || RUANG_UNIT[a.k.unit as UnitKunjungan],
      encounter: enc
        ? { id: enc.ihsId, status: "terkirim", terkirimAt: enc.lastSyncAt.toISOString() }
        : { id: null, status: "belum", terkirimAt: null },
    };
  });
}

/** Tarif RS bruto episode (perkiraan dari ringkasan billing; angka pasti per kategori di detail). */
export function brutoDari(ep: Episode, ctx: KonteksEpisode): number {
  return ep.anggota.reduce((s, a) => {
    const b = ctx.billing.get(a.k.id);
    return s + (b ? (b.bruto ?? b.total) : 0);
  }, 0);
}

/** Kode ICD-10(-IM) tuberkulosis A15–A19 — wajib No. Register SITB tervalidasi sebelum final (E2066). */
export const kodeTb = (kode: string) => TB.test(kode.trim().toUpperCase());

/** Kode TB di diagnosa klinis anggota episode (unik, urut kemunculan). */
export function kodeTbEpisode(ep: Episode, ctx: KonteksEpisode): string[] {
  const ids = new Set(idsAnggota(ep));
  return [...new Set(ctx.diagnosa.filter((d) => ids.has(d.kunjunganId) && kodeTb(d.kodeIcd10)).map((d) => d.kodeIcd10))];
}

/** Ventilasi mekanik invasif episode, dipotong ke [masuk, pulang] (lib/services/ventilasi). */
export function ventilasiEpisode(ep: Episode, ctx: KonteksEpisode, kini = new Date()): RingkasVentilasi {
  const episode = ep.anggota.flatMap((a) => ctx.ventilasi.get(a.k.id) ?? []);
  return ringkasVentilasi(episode, { masuk: masukDari(ep), pulang: pulangDari(ep, ctx) }, kini);
}

/** Kode prosedur klinis episode (cadangan pra-cek ventilator bila klaim belum dikoding). */
export function kodeProsedurEpisode(ep: Episode, ctx: KonteksEpisode): string[] {
  const ids = new Set(idsAnggota(ep));
  return ctx.prosedur.filter((p) => ids.has(p.kunjunganId)).map((p) => p.kode);
}

export function adaTb(ep: Episode, ctx: KonteksEpisode): boolean {
  return kodeTbEpisode(ep, ctx).length > 0;
}

const TAUTAN_UNIT: Record<UnitKunjungan, string> = {
  IGD: "/ehis-care/igd",
  RawatJalan: "/ehis-care/rawat-jalan",
  RawatInap: "/ehis-care/rawat-inap",
};

/**
 * `tb` dapat ditimpa pemanggil yang mengenal koding klaim (diagnosa TB bisa hanya ada di koding koder);
 * absen = dari diagnosa klinis episode saja (kandidat belum punya koding).
 */
export function faktaKesiapan(
  ep: Episode,
  ctx: KonteksEpisode,
  opts: { nikKoder: boolean; untariffed?: number; tb?: boolean; sitbValid?: boolean; kodeProsedur?: string[] },
): FaktaKesiapan {
  const vent = ventilasiEpisode(ep, ctx);
  const ids = idsAnggota(ep);
  const draft = ids.filter((id) => ctx.billing.get(id)?.lifecycle !== "Final").length;
  return {
    selesai: SELESAI.has(ep.utama.status) || ep.utama.selesaiAt != null,
    invoiceFinal: draft === 0,
    invoiceDraft: draft,
    untariffed: opts.untariffed ?? 0,
    identitas: { masalah: masalahIdentitas(ep.utama.pasien.tanggalLahir, masukDari(ep)) },
    nikKoder: opts.nikKoder,
    tb: opts.tb ?? adaTb(ep, ctx),
    sitbValid: opts.sitbValid ?? false,
    resumeTte: ctx.resumeTte.has(ep.utama.id),
    nikDukcapil: Boolean(ep.utama.pasien.idSatusehat),
    encounter: { terkirim: ids.filter((id) => ctx.encounter.has(id)).length, total: ids.length },
    ventilator: { berjalan: vent.berjalan, ...cekKodeVentilasi(vent, opts.kodeProsedur ?? kodeProsedurEpisode(ep, ctx)) },
  };
}

export function tautanRawat(ep: Episode): string {
  return `${TAUTAN_UNIT[ep.utama.unit as UnitKunjungan]}/${ep.utama.id}`;
}

export function keKandidat(ep: Episode, ctx: KonteksEpisode, opts: { nikKoder: boolean; bulanWajibRme: string }): KandidatDTO {
  const masuk = masukDari(ep);
  const pulang = pulangDari(ep, ctx);
  const tenggat = tenggatDari(pulang, masuk);
  return {
    kunjunganId: ep.utama.id,
    noSep: ep.sep.noSep ?? "",
    pasien: pasienDari(ep),
    jenisRawat: jenisRawatDari(ep),
    episode: episodeDto(ep, ctx),
    masukAt: masuk.toISOString(),
    pulangAt: pulang?.toISOString() ?? null,
    dpjp: dpjpDari(ep, ctx),
    kelasHak: kelasHakDari(ep),
    tarifRsBruto: brutoDari(ep, ctx),
    kesiapan: hitungKesiapan(faktaKesiapan(ep, ctx, opts), tenggat.bulanLayanan, opts.bulanWajibRme, tautanRawat(ep)),
    tenggat,
  };
}

// ── Diagnosa & prosedur klinis (C-D07) ──────────────────────

const TIPE_DX = new Set(["Utama", "Sekunder", "Komplikasi", "Komorbid"]);
const STATUS_DX = new Set(["Pasti", "Dicurigai", "Diferensial"]);

export function klinisDari(ep: Episode, ctx: KonteksEpisode): KlinisKlaimDTO {
  const unit = new Map(ep.anggota.map((a) => [a.k.id, a.k.unit as UnitKunjungan]));
  const diagnosa: DiagnosaKlinisDTO[] = ctx.diagnosa
    .filter((d) => unit.has(d.kunjunganId))
    .map((d) => ({
      id: d.id,
      kunjunganId: d.kunjunganId,
      unit: unit.get(d.kunjunganId)!,
      kode: d.kodeIcd10,
      nama: d.namaDiagnosis,
      tipe: (TIPE_DX.has(d.tipe) ? d.tipe : "Sekunder") as DiagnosaKlinisDTO["tipe"],
      status: (STATUS_DX.has(d.status) ? d.status : "Pasti") as DiagnosaKlinisDTO["status"],
      penulis: d.pemeriksa,
      at: d.createdAt.toISOString(),
      padananIm: null,
    }))
    // Utama kunjungan utama dulu, lalu urut waktu.
    .sort((a, b) => Number(b.tipe === "Utama" && b.kunjunganId === ep.utama.id) - Number(a.tipe === "Utama" && a.kunjunganId === ep.utama.id));
  const prosedur: ProsedurKlinisDTO[] = ctx.prosedur
    .filter((p) => unit.has(p.kunjunganId))
    .map((p) => ({
      id: p.id,
      kunjunganId: p.kunjunganId,
      unit: unit.get(p.kunjunganId)!,
      kode: p.kode,
      nama: p.nama,
      jumlah: 1,
      penulis: p.pemeriksa,
      at: p.createdAt.toISOString(),
      padananIm: null,
    }));
  return { diagnosa, prosedur };
}
