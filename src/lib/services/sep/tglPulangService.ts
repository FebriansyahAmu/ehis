// Tanggal pulang SEP rawat inap — dikirim OTOMATIS saat kunjungan RI diselesaikan
// (`kirimOtomatis`, dipanggil kunjunganService.transition complete SESUDAH tx, R4). Server menurunkan
// tanggal pulang dari tanggal keluar efektif kunjungan (selesaiAt, zona RS) dan status pulang dari
// disposisi terakhir → V-Claim SEP/2.0/updtglplg → simpan ke bpjs.SEP dengan penjaga versi.
// Gagal → pesan disimpan di `sep.tglPulangGalat`; `update` (PUT) = kirim ulang / lengkapi data
// yang tak ada di EHIS (No. surat meninggal, No. LP KLL).
// `gerbangSuratKontrol` dipakai jadwalKontrolService: surat kontrol RI hanya terbit bila kunjungan
// sudah selesai dan (pasien BPJS) tanggal pulang di SEP sudah sama dengan tanggal keluar.

import type { Actor } from "@/lib/auth/actor";
import type { BPJSError } from "@/lib/bpjs/bpjsShared";
import type { UpdateTglPulangPayload } from "@/lib/bpjs/bpjsContracts";
import * as bpjsDal from "@/lib/dal/bpjsDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as disposisiDal from "@/lib/dal/disposisi/disposisiDal";
import { Errors } from "@/lib/errors/appError";
import { rsDayKey } from "@/lib/time/rsTime";
import { resolveActorNama } from "@/lib/services/actorName";
import { updateTglPulangVclaim } from "@/lib/services/bpjs/sepUpdate";
import { loadKunjunganInScope } from "@/lib/services/clinicalScope";
import {
  ALASAN_TAHAP, STATUS_SELESAI, statusPulangDariDisposisi, tahapPulang, type StatusPulangKode,
} from "@/lib/sep/pulangSep";
import type { KematianDTO } from "@/lib/schemas/disposisi/kematian";
import type { PulangSepDTO, UpdateTglPulangInput } from "@/lib/schemas/sep/tglPulang";

const isBpjs = (t: string): boolean => t === "BPJS_Non_PBI" || t === "BPJS_PBI";
const ymd = (d: Date | null | undefined): string | null => (d ? d.toISOString().slice(0, 10) : null);
const asDate = (s: string): Date => new Date(`${s}T00:00:00.000Z`);
const STATUS_KODE = new Set(["1", "3", "4", "5"]);

function pesanGalat(e: BPJSError): string {
  const code = "code" in e && typeof e.code === "string" ? e.code : "500";
  const message = "message" in e && typeof e.message === "string" ? e.message : "Permintaan BPJS gagal";
  return `BPJS ${code}: ${message}`;
}

export interface HasilKirimOtomatis {
  status: "terkirim" | "gagal" | "dilewati";
  /** Alasan gagal / dilewati (null = tak perlu diberitahukan). */
  pesan: string | null;
  tglPulang?: string | null;
}

type Kunjungan = NonNullable<Awaited<ReturnType<typeof kunjunganDal.findById>>>;
type Disposisi = Awaited<ReturnType<typeof disposisiDal.findLatest>>;

/** Tanggal meninggal: dari isian disposisi (string FE) bila berbentuk tanggal, else hari waktu keluar. */
function tglMeninggalSaran(d: Disposisi): string | null {
  if (!d || d.jenis !== "Meninggal") return null;
  const m = d.meninggalWaktu?.match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : rsDayKey(d.waktuKeluar);
}

const noSuratTercatat = (d: Disposisi): string | null => (d?.kematian as KematianDTO | null | undefined)?.noSurat || null;

function bangunDTO(k: Kunjungan, d: Disposisi, now: Date): PulangSepDTO {
  const selesai = (STATUS_SELESAI as readonly string[]).includes(k.status) && !!k.selesaiAt;
  const tglKeluar = selesai && k.selesaiAt ? rsDayKey(k.selesaiAt) : null;
  const bpjs = isBpjs(k.penjaminTipe);
  const s = k.sep && !k.sep.deletedAt ? k.sep : null;
  const sepTerbit = !!s && s.status === "Terbit" && !!s.noSep && s.jnsPelayanan === "RawatInap";
  const sepTglPulang = s ? ymd(s.tglPulang) : null;

  const tahap = tahapPulang({
    selesai, bpjs, disposisiJenis: d?.jenis ?? null, tglKeluar, sepTerbit, sepTglPulang,
  });

  return {
    kunjungan: {
      id: k.id,
      status: k.status,
      selesaiAt: k.selesaiAt?.toISOString() ?? null,
      selesaiPertamaAt: k.selesaiPertamaAt?.toISOString() ?? null,
      tglKeluar,
    },
    disposisi: d
      ? { jenis: d.jenis, waktuKeluar: d.waktuKeluar.toISOString(), dokter: d.dokter, diagnosaKeluar: d.diagnosaKeluar }
      : null,
    peserta: {
      nama: k.pasien.nama,
      noRm: k.pasien.noRm,
      kelamin: k.pasien.gender as "L" | "P",
      tglLahir: ymd(k.pasien.tanggalLahir),
      noKartu: s?.noKartu ?? null,
    },
    bpjs,
    sep: s
      ? {
          noSep: s.noSep ?? "",
          tglSep: ymd(s.tglSep) ?? "",
          jnsPelayanan: s.jnsPelayanan,
          terbit: sepTerbit,
          diagAwal: s.diagAwal,
          kll: s.lakaLantas !== "BKLL",
          noLp: s.noLp,
          tglPulang: sepTglPulang,
          statusPulang: s.statusPulang && STATUS_KODE.has(s.statusPulang) ? (s.statusPulang as StatusPulangKode) : null,
          noSuratMeninggal: s.noSuratMeninggal,
          tglMeninggal: ymd(s.tglMeninggal),
          noLpManual: s.noLpManual,
          tglPulangAt: s.tglPulangAt?.toISOString() ?? null,
          tglPulangOleh: s.tglPulangOleh,
          tglPulangGalat: s.tglPulangGalat,
          version: s.version,
        }
      : null,
    saran: {
      tglPulang: tglKeluar,
      statusPulang: statusPulangDariDisposisi(d?.jenis),
      tglMeninggal: tglMeninggalSaran(d),
      noSuratMeninggal: noSuratTercatat(d),
    },
    tahap,
    alasan: tahap === "siap" ? null : ALASAN_TAHAP[tahap],
    hariIni: rsDayKey(now),
  };
}

export function makeTglPulangService(deps: { clock?: { now: () => Date } } = {}) {
  const clock = deps.clock ?? { now: () => new Date() };

  async function muat(kunjunganId: string, actor: Actor) {
    await loadKunjunganInScope(kunjunganId, actor);
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    if (k.unit !== "RawatInap") throw Errors.validation("Tanggal pulang SEP hanya untuk kunjungan rawat inap");
    const d = await disposisiDal.findLatest(kunjunganId);
    return { k, d };
  }

  /** GET — status langkah pulang SEP + gerbang surat kontrol. */
  async function getStatus(kunjunganId: string, actor: Actor): Promise<PulangSepDTO> {
    const { k, d } = await muat(kunjunganId, actor);
    return bangunDTO(k, d, clock.now());
  }

  /** Inti kirim: validasi isian pelengkap → V-Claim (di luar tx) → simpan ke SEP (penjaga versi). */
  async function kirimInti(
    k: Kunjungan, d: Disposisi, isian: Omit<UpdateTglPulangInput, "version">, version: number, actor: Actor,
  ): Promise<void> {
    const dto = bangunDTO(k, d, clock.now());
    if (dto.tahap === "belum-selesai") throw Errors.validation(ALASAN_TAHAP["belum-selesai"]);
    if (!dto.bpjs) throw Errors.validation("Tanggal pulang SEP hanya untuk peserta BPJS Kesehatan");
    const sep = k.sep;
    if (!sep || !dto.sep?.terbit || !sep.noSep) throw Errors.validation(ALASAN_TAHAP["tanpa-sep"]);
    if (sep.version !== version) {
      throw Errors.conflictVersion("SEP telah diubah petugas lain — muat ulang, lalu ulangi");
    }
    const statusPulang = dto.saran.statusPulang;
    if (!statusPulang) throw Errors.validation("Disposisi kepulangan belum tercatat — selesaikan kunjungan dulu");
    const tglPulang = dto.saran.tglPulang as string; // tahap ≠ belum-selesai → terisi

    const meninggal = statusPulang === "4";
    const noSuratMeninggal = meninggal ? isian.noSuratMeninggal : "";
    const tglMeninggal = meninggal ? (isian.tglMeninggal || dto.saran.tglMeninggal || tglPulang) : "";
    if (meninggal && !noSuratMeninggal) {
      throw Errors.validation("No. surat keterangan meninggal wajib diisi", { field: "noSuratMeninggal" });
    }
    if (meninggal && tglMeninggal > tglPulang) {
      throw Errors.validation("Tanggal meninggal tidak boleh sesudah tanggal pulang", { field: "tglMeninggal" });
    }
    const kll = sep.lakaLantas !== "BKLL";
    const noLpManual = kll ? (isian.noLpManual || sep.noLp || "") : "";
    if (kll && !noLpManual) {
      throw Errors.validation("No. LP wajib diisi untuk SEP kecelakaan lalu lintas", { field: "noLpManual" });
    }

    const user = await resolveActorNama(actor);
    const payload: UpdateTglPulangPayload = {
      noSep: sep.noSep,
      statusPulang,
      noSuratMeninggal,
      tglMeninggal,
      tglPulang,
      noLPManual: noLpManual,
      user,
    };
    const res = await updateTglPulangVclaim(payload, {
      actor: actor.userId, actorRole: actor.roles[0] ?? "clinical", noKartu: sep.noKartu,
    });
    if (!res.ok) throw Errors.validation(pesanGalat(res.error), { sepReject: true });

    const n = await bpjsDal.updateSepPulang(sep.id, sep.version, {
      tglPulang: asDate(tglPulang),
      statusPulang,
      noSuratMeninggal: noSuratMeninggal || null,
      tglMeninggal: tglMeninggal ? asDate(tglMeninggal) : null,
      noLpManual: noLpManual || null,
      tglPulangAt: clock.now(),
      tglPulangOleh: user,
    });
    if (n === 0) throw Errors.conflictVersion("SEP telah diubah petugas lain — muat ulang, lalu ulangi");
  }

  /** PUT — kirim ulang (gagal otomatis) / lengkapi surat meninggal · No. LP, lalu simpan ke SEP. */
  async function update(kunjunganId: string, input: UpdateTglPulangInput, actor: Actor): Promise<PulangSepDTO> {
    const { k, d } = await muat(kunjunganId, actor);
    const { version, ...isian } = input;
    try {
      await kirimInti(k, d, isian, version, actor);
    } catch (e) {
      if (k.sep) await bpjsDal.setSepPulangGalat(k.sep.id, e instanceof Error ? e.message : "Pengiriman gagal");
      throw e;
    }
    return getStatus(kunjunganId, actor);
  }

  /**
   * Kirim OTOMATIS sesudah kunjungan RI diselesaikan (dipanggil di LUAR tx transisi). Tak pernah
   * melempar: galat dicatat di `sep.tglPulangGalat` + dikembalikan agar FE memberi tahu petugas.
   * Dilewati bila bukan RI/BPJS, SEP RI belum terbit, atau SEP sudah berisi tanggal & status sama
   * (mis. "Selesaikan kembali" perbaikan pengimputan).
   */
  async function kirimOtomatis(kunjunganId: string, actor: Actor): Promise<HasilKirimOtomatis> {
    let sepId: string | null = null;
    try {
      const k = await kunjunganDal.findById(kunjunganId);
      if (!k || k.unit !== "RawatInap") return { status: "dilewati", pesan: null };
      const d = await disposisiDal.findLatest(kunjunganId);
      const dto = bangunDTO(k, d, clock.now());
      if (!dto.bpjs || !dto.sep?.terbit || !k.sep || dto.tahap === "belum-selesai") {
        return { status: "dilewati", pesan: dto.bpjs && !dto.sep?.terbit ? ALASAN_TAHAP["tanpa-sep"] : null };
      }
      sepId = k.sep.id;
      if (dto.sep.tglPulang === dto.saran.tglPulang && dto.sep.statusPulang === dto.saran.statusPulang) {
        return { status: "dilewati", pesan: null };
      }
      await kirimInti(k, d, {
        noSuratMeninggal: k.sep.noSuratMeninggal ?? dto.saran.noSuratMeninggal ?? "",
        tglMeninggal: ymd(k.sep.tglMeninggal) ?? "",
        noLpManual: k.sep.noLpManual ?? "",
      }, k.sep.version, actor);
      return { status: "terkirim", pesan: null, tglPulang: dto.saran.tglPulang };
    } catch (e) {
      const pesan = e instanceof Error && e.message ? e.message : "Pengiriman tanggal pulang gagal";
      if (sepId) await bpjsDal.setSepPulangGalat(sepId, pesan).catch(() => undefined);
      return { status: "gagal", pesan };
    }
  }

  /**
   * Gerbang surat kontrol (dipakai jadwalKontrolService untuk kunjungan RI). Tanpa cek scope —
   * pemanggil sudah lewat route() ber-scope kunjungan. Mengembalikan tanggal pulang & No. SEP RI.
   */
  async function gerbangSuratKontrol(kunjunganId: string): Promise<{ tglPulang: string; noSep: string | null; hariIni: string }> {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    const d = await disposisiDal.findLatest(kunjunganId);
    const dto = bangunDTO(k, d, clock.now());
    if (dto.tahap !== "siap") throw Errors.validation(dto.alasan ?? "Surat kontrol belum dapat diterbitkan");
    return { tglPulang: dto.saran.tglPulang as string, noSep: dto.bpjs ? dto.sep?.noSep ?? null : null, hariIni: dto.hariIni };
  }

  return { getStatus, update, kirimOtomatis, gerbangSuratKontrol };
}

export const tglPulangService = makeTglPulangService();
