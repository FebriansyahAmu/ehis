import "server-only";

/**
 * Periode klaim (C-A24, EKL-FR-B1 "saring periode"): rentang bulan layanan menurut zona RS + ringkasan per bulan
 * untuk jendela bulan berjalan … 6 bulan sebelumnya (klaim lebih lama sudah kedaluwarsa).
 * • Belum diklaim = episode SEP terbit yang tak satu pun kunjungannya jadi anggota klaim hidup — disusun dengan
 *   `gabungEpisode` yang SAMA dengan daftar kandidat, tanggal acuan sama dengan `pulangDari`/`masukDari`.
 * • Klaim = acuan periode tersimpan (`klaim.periode_at`, tgl_pulang yang terakhir dikirim ke E-Klaim).
 * Kueri ramping + dipotong per 5.000 ID (batas parameter kueri), tanpa memuat billing/kesiapan.
 */

import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import * as sumberDal from "@/lib/dal/eklaim/sumberDal";
import { geserBulan, jendelaBulan, ringkasPeriode, type FaktaKandidatPeriode, type FaktaKlaimPeriode } from "@/lib/eklaim/periode";
import type { PeriodeDTO } from "@/lib/schemas/eklaim/klaim";
import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";
import { asalPerRiDari, gabungEpisode, unitSep } from "./episodeService";
import { tenggatDari } from "./kesiapan";
import { statusBpjsDari, tahapDari } from "./klaimMapper";

/** Batas baris sumber per ringkasan — lewat batas → `terpotong` (angka bisa kurang). */
const BATAS_RINGKAS = 50_000;
const POTONG = 5_000;

/** Rentang instan satu bulan layanan menurut zona RS: [awal bulan, awal bulan berikutnya). */
export function rentangBulanRs(bulan: string): { dari: Date; sampai: Date } {
  const dari = rsStartOfDay(`${bulan}-01`);
  const sampai = rsStartOfDay(`${geserBulan(bulan, 1)}-01`);
  if (!dari || !sampai) throw new Error(`Bulan tidak valid: ${bulan}`);
  return { dari, sampai };
}

async function perPotong<T, R>(ids: readonly T[], fn: (potong: T[]) => Promise<readonly R[]>): Promise<R[]> {
  const hasil: R[] = [];
  for (let i = 0; i < ids.length; i += POTONG) hasil.push(...(await fn(ids.slice(i, i + POTONG))));
  return hasil;
}

async function faktaKandidat(dari: Date, sampai: Date): Promise<{ fakta: FaktaKandidatPeriode[]; terpotong: boolean }> {
  const seps = await sumberDal.listSepRingkasRentang({ dari, sampai, limit: BATAS_RINGKAS });
  const { riIds, igdIds } = unitSep(seps);
  const spri = [
    ...(await perPotong([...riIds], (c) => sumberDal.listSpriDikonsumsi({ riKunjunganIds: c }))),
    ...(await perPotong([...igdIds], (c) => sumberDal.listSpriDikonsumsi({ asalKunjunganIds: c }))),
  ];
  const asal = await perPotong([...new Set(asalPerRiDari(spri, riIds).values())], (c) => sumberDal.findKunjunganRingkasByIds(c));
  const eps = gabungEpisode(seps, spri, new Map(asal.map((k) => [k.id, k])));

  const anggota = [...new Set(eps.flatMap((e) => e.anggota.map((a) => a.k.id)))];
  const terklaim = new Set(await perPotong(anggota, async (c) => [...(await klaimDal.listKunjunganTerklaim(c))]));
  const belum = eps.filter((e) => !e.anggota.some((a) => terklaim.has(a.k.id)));

  // Disposisi terbaru per kunjungan utama (DAL mengurutkan waktu keluar terbaru dulu) — sama dengan muatKonteks.
  const disp = await perPotong(belum.map((e) => e.utama.id), (c) => sumberDal.listDisposisi(c));
  const keluar = new Map<string, Date>();
  for (const d of disp) if (!keluar.has(d.kunjunganId)) keluar.set(d.kunjunganId, d.waktuKeluar);

  const fakta = belum.map((e): FaktaKandidatPeriode => {
    const pulang = keluar.get(e.utama.id) ?? e.utama.selesaiAt ?? null;
    return {
      bulan: tenggatDari(pulang, e.anggota[0].k.waktuKunjungan).bulanLayanan,
      jenisRawat: e.utama.unit === "RawatInap" ? "RI" : "RJ",
      sudahPulang: pulang !== null,
    };
  });
  return { fakta, terpotong: seps.length >= BATAS_RINGKAS };
}

async function faktaKlaim(dari: Date, sampai: Date): Promise<{ fakta: FaktaKlaimPeriode[]; terpotong: boolean }> {
  const rows = await klaimDal.listRingkasPeriode({ dari, sampai, limit: BATAS_RINGKAS });
  const fakta = rows
    .filter((r): r is typeof r & { periodeAt: Date } => r.periodeAt !== null)
    .map((r) => ({
      bulan: tenggatDari(r.periodeAt, r.periodeAt).bulanLayanan,
      jenisRawat: r.jenisRawat === "RI" ? ("RI" as const) : ("RJ" as const),
      tahap: tahapDari(r.tahap),
      statusBpjs: statusBpjsDari(r.statusBpjs),
    }));
  return { fakta, terpotong: rows.length >= BATAS_RINGKAS };
}

/** C-A24 — ringkasan jendela periode (bulan berjalan + 6 bulan sebelumnya). */
export async function ringkas(sekarang: Date = new Date()): Promise<PeriodeDTO> {
  const hariIni = rsDayKey(sekarang);
  const jendela = jendelaBulan(hariIni);
  const { dari } = rentangBulanRs(jendela[jendela.length - 1]);
  const { sampai } = rentangBulanRs(jendela[0]);
  const [kandidat, klaim] = await Promise.all([faktaKandidat(dari, sampai), faktaKlaim(dari, sampai)]);
  return ringkasPeriode(hariIni, kandidat.fakta, klaim.fakta, kandidat.terpotong || klaim.terpotong);
}
