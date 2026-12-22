// Turunan data Beranda Antrean (murni, diuji): siapa yang sedang menunggu, apa yang perlu ditindaklanjuti,
// alur pasien per tahap, keadaan tiap poli, dan antrean tiap loket. Komponen hanya menyusun teksnya.

import type { JadwalDokter } from "@/lib/master/jadwalDokterStore";
import { HARI_ALL, hariFromTanggal } from "@/lib/master/jadwalDokterStore";
import type { JadwalDisplayDTO } from "@/lib/schemas/antrean/display";
import { praktikPada } from "../display/jadwalDisplay";
import { kapasitasPoli } from "../kapasitas";
import { adaLoket, cariLoket, samaLoket, type PosConfig } from "../loketAntrean";
import type { PanggilanRef } from "../loketStore";
import { jumlahKirim, siapLapor } from "../monitorTask";
import type { AntreanRecord, AntreanStatus, SumberAntrean, TaskId } from "../types";

/** Teks tanggal yang sama dengan `AntreanRecord.tanggal`. */
export const tanggalAntrean = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

/** Antrean hari ini saja, dari yang paling dulu mengambil nomor. */
export function antreanHariIni(byKode: Readonly<Record<string, AntreanRecord>>, sekarang: Date): AntreanRecord[] {
  const hariIni = tanggalAntrean(sekarang);
  return Object.values(byKode)
    .filter((a) => a.tanggal === hariIni)
    .toSorted((a, b) => a.createdAt - b.createdAt);
}

// ── Menunggu sekarang ──────────────────────────────────────

export type TitikTunggu = "loket" | "poli" | "farmasi";

/** Status menunggu → titiknya dan task yang menandai pasien mulai menunggu di situ. */
const MENUNGGU: Partial<Record<AntreanStatus, { titik: TitikTunggu; sejak: TaskId }>> = {
  MenungguAdmisi: { titik: "loket", sejak: 1 },
  MenungguPoli: { titik: "poli", sejak: 3 },
  MenungguFarmasi: { titik: "farmasi", sejak: 5 },
};

/**
 * Menit menunggu di titiknya sekarang; null bila sedang tidak menunggu. Dihitung dari task, bukan dari
 * waktu ambil nomor: booking Mobile JKN bisa dibuat sehari sebelum pasiennya datang.
 */
export function menitMenunggu(rec: AntreanRecord, sekarang: number): number | null {
  const m = MENUNGGU[rec.status];
  if (!m) return null;
  const sejak = rec.tasks.find((t) => t.taskid === m.sejak)?.waktu ?? rec.createdAt;
  return Math.max(0, Math.floor((sekarang - sejak) / 60_000));
}

export interface Penunggu {
  rec: AntreanRecord;
  menit: number;
}

/** Yang sedang menunggu, paling lama dulu. */
export function penunggu(list: readonly AntreanRecord[], sekarang: number): Penunggu[] {
  return list
    .flatMap((rec) => {
      const menit = menitMenunggu(rec, sekarang);
      return menit === null ? [] : [{ rec, menit }];
    })
    .toSorted((a, b) => b.menit - a.menit);
}

export const titikTunggu = (rec: AntreanRecord): TitikTunggu | null => MENUNGGU[rec.status]?.titik ?? null;

export interface RingkasanTitik {
  titik: TitikTunggu;
  n: number;
  /** Menit tunggu terlama; null bila kosong. */
  terlama: number | null;
}

/** `daftar` = hasil `penunggu`, sudah urut paling lama dulu. */
export function perTitik(daftar: readonly Penunggu[]): RingkasanTitik[] {
  return (["loket", "poli", "farmasi"] as const).map((titik) => {
    const di = daftar.filter((p) => titikTunggu(p.rec) === titik);
    return { titik, n: di.length, terlama: di[0]?.menit ?? null };
  });
}

// ── Perlu ditindaklanjuti ──────────────────────────────────

export type NadaPerhatian = "rose" | "amber";

export type Perhatian = { nada: NadaPerhatian } & (
  | { jenis: "tanpaLoket" }
  | { jenis: "tungguLama"; batas: 30 | 60; n: number; terlama: Penunggu }
  | { jenis: "kirimBpjs"; gagal: number; antre: number; nomor: string[] }
  | { jenis: "loketTutup"; loket: { nama: string; huruf: string; n: number }[] }
  | { jenis: "belumDatang"; panggilan: { rec: AntreanRecord; kali: number }[] }
  | { jenis: "bookingLewat"; nomor: string[] }
);

export interface SumberPerhatian {
  list: readonly AntreanRecord[];
  daftarPos: readonly PosConfig[];
  panggilan: Readonly<Record<string, PanggilanRef>>;
  sekarang: number;
}

/** Yang perlu tindakan petugas, yang mendesak (rose) di atas. */
export function perluPerhatian({ list, daftarPos, panggilan, sekarang }: SumberPerhatian): Perhatian[] {
  const out: Perhatian[] = [];

  if (!adaLoket(daftarPos)) out.push({ jenis: "tanpaLoket", nada: "rose" });

  const lama = penunggu(list, sekarang).filter((p) => p.menit >= 30);
  if (lama.length > 0) {
    const batas = lama[0].menit >= 60 ? 60 : 30;
    out.push({ jenis: "tungguLama", nada: batas === 60 ? "rose" : "amber", batas, n: lama.filter((p) => p.menit >= batas).length, terlama: lama[0] });
  }

  // Nomor loket yang poli dan dokternya belum dipilih memang belum bisa dilaporkan, jadi tidak dihitung.
  const bisaLapor = list.filter(siapLapor).map((rec) => ({ rec, n: jumlahKirim(rec.tasks) }));
  const gagal = bisaLapor.reduce((s, r) => s + r.n.gagal, 0);
  const antre = bisaLapor.reduce((s, r) => s + r.n.pending, 0);
  if (gagal + antre > 0) {
    const nomor = bisaLapor.filter((r) => (gagal > 0 ? r.n.gagal : r.n.pending) > 0).map((r) => r.rec.nomorAntrean);
    out.push({ jenis: "kirimBpjs", nada: gagal > 0 ? "rose" : "amber", gagal, antre, nomor });
  }

  const tutup = daftarPos.flatMap((p) =>
    p.loket
      .filter((l) => l.tutup)
      .map((l) => ({ nama: l.nama, huruf: l.huruf, n: list.filter((r) => r.status === "MenungguAdmisi" && samaLoket(r.loket, { pos: p.kode, loket: l.kode })).length })),
  ).filter((l) => l.n > 0);
  if (tutup.length > 0) out.push({ jenis: "loketTutup", nada: "amber", loket: tutup });

  const ulang = list.flatMap((rec) => {
    const n = rec.status === "DipanggilAdmisi" ? (panggilan[rec.kodebooking]?.recalls ?? 0) : 0;
    return n > 0 ? [{ rec, kali: n + 1 }] : [];
  });
  if (ulang.length > 0) out.push({ jenis: "belumDatang", nada: "amber", panggilan: ulang.toSorted((a, b) => b.kali - a.kali) });

  const lewat = list.filter((r) => r.status === "Booked" && r.estimasiDilayani !== undefined && r.estimasiDilayani < sekarang);
  if (lewat.length > 0) out.push({ jenis: "bookingLewat", nada: "amber", nomor: lewat.map((r) => r.nomorAntrean) });

  return out.toSorted((a, b) => Number(b.nada === "rose") - Number(a.nada === "rose"));
}

// ── Alur pasien ────────────────────────────────────────────

export type TahapKey = "belumHadir" | "admisi" | "poli" | "farmasi" | "selesai";

export interface Tahap {
  key: TahapKey;
  label: string;
  n: number;
  /** Rincian status di tahap ini, mis. "2 menunggu, 1 dipanggil". */
  rincian: string;
}

/** Tahap tempat pasien menunggu di rumah sakit, calon "terpadat". */
const DI_RS: readonly TahapKey[] = ["admisi", "poli", "farmasi"];

export interface AlurPasien {
  tahap: Tahap[];
  batal: number;
  total: number;
  /** Tahap terpadat; null bila tidak ada yang unggul sendiri. */
  terpadat: TahapKey | null;
}

export function alurPasien(list: readonly AntreanRecord[]): AlurPasien {
  const n = (s: AntreanStatus) => list.filter((a) => a.status === s).length;
  const susun = (key: TahapKey, label: string, bagian: [number, string][], kosong: string): Tahap => ({
    key,
    label,
    n: bagian.reduce((t, [v]) => t + v, 0),
    rincian: bagian.filter(([v]) => v > 0).map(([v, teks]) => (bagian.length > 1 ? `${v} ${teks}` : teks)).join(", ") || kosong,
  });

  const tahap: Tahap[] = [
    susun("belumHadir", "Belum hadir", [[n("Booked"), "booking belum check-in"]], "tidak ada booking"),
    susun("admisi", "Loket", [[n("MenungguAdmisi"), "menunggu"], [n("DipanggilAdmisi"), "dipanggil"], [n("DilayaniAdmisi"), "dilayani"]], "kosong"),
    susun("poli", "Poli", [[n("MenungguPoli"), "menunggu"], [n("DilayaniPoli"), "dilayani"]], "kosong"),
    susun("farmasi", "Farmasi", [[n("MenungguFarmasi"), "menunggu obat"]], "kosong"),
    susun("selesai", "Selesai", [[n("Selesai"), "pelayanan tuntas"]], "belum ada"),
  ];
  const urut = tahap.filter((t) => DI_RS.includes(t.key) && t.n > 0).toSorted((a, b) => b.n - a.n);
  const unggul = urut.length > 0 && urut[0].n > (urut[1]?.n ?? 0);
  return { tahap, batal: n("Batal") + n("TidakHadir"), total: list.length, terpadat: unggul ? urut[0].key : null };
}

export function jumlahSumber(list: readonly AntreanRecord[]): { sumber: SumberAntrean; n: number }[] {
  return (["Onsite", "MJKN", "Website"] as const).map((sumber) => ({ sumber, n: list.filter((a) => a.sumber === sumber).length }));
}

// ── Poli hari ini ──────────────────────────────────────────

export type PraktikPoli =
  | { keadaan: "berlangsung"; dokter: number; sampai: string }
  | { keadaan: "akan"; mulai: string }
  | { keadaan: "selesai"; sampai: string }
  | { keadaan: "tidakAda" };

export interface PoliHariIni {
  kode: string;
  nama: string;
  menunggu: number;
  dilayani: number;
  /** Menit tunggu terlama; null bila tidak ada yang menunggu. */
  terlama: number | null;
  /** Nomor yang diterbitkan hari ini (tanpa yang batal) dibanding kuota jadwal. */
  terpakai: number;
  kuota: number;
  praktik: PraktikPoli;
}

const URUT_PRAKTIK: Record<PraktikPoli["keadaan"], number> = { berlangsung: 0, akan: 1, selesai: 2, tidakAda: 3 };

const jadwalAktif = (jadwal: readonly JadwalDokter[]): JadwalDisplayDTO[] =>
  jadwal
    .filter((d) => d.status === "Aktif")
    .map((d) => ({
      dokter: d.dokterNama,
      poli: d.poliNama,
      poliKode: d.poliKode,
      slots: d.slots.map(({ id, hari, jamMulai, jamSelesai }) => ({ id, hari: HARI_ALL.indexOf(hari) + 1, jamMulai, jamSelesai })),
    }));

/** Poli yang praktik hari ini atau punya antrean; yang paling banyak menunggu di atas. */
export function poliHariIni(list: readonly AntreanRecord[], jadwal: readonly JadwalDokter[], sekarang: Date): PoliHariIni[] {
  const praktik = praktikPada(jadwalAktif(jadwal), sekarang, sekarang);
  const kini = sekarang.getTime();

  return kapasitasPoli(jadwal, hariFromTanggal(sekarang))
    .flatMap((k): PoliHariIni[] => {
      const milik = list.filter((r) => r.kodepoli === k.poliKode && r.status !== "Batal" && r.status !== "TidakHadir");
      if (k.sesi === 0 && milik.length === 0) return [];
      const tunggu = penunggu(milik, kini).filter((p) => titikTunggu(p.rec) === "poli");
      return [
        {
          kode: k.poliKode,
          nama: k.poliNama,
          menunggu: tunggu.length,
          dilayani: milik.filter((r) => r.status === "DilayaniPoli").length,
          terlama: tunggu[0]?.menit ?? null,
          terpakai: milik.length,
          kuota: k.kuotaJKN + k.kuotaNonJKN,
          praktik: praktikPoli(praktik.filter((b) => b.poliKode === k.poliKode)),
        },
      ];
    })
    .toSorted(
      (a, b) =>
        b.menunggu - a.menunggu ||
        URUT_PRAKTIK[a.praktik.keadaan] - URUT_PRAKTIK[b.praktik.keadaan] ||
        a.nama.localeCompare(b.nama, "id"),
    );
}

function praktikPoli(baris: ReturnType<typeof praktikPada>): PraktikPoli {
  const akhir = (b: typeof baris) => b.reduce((m, x) => (x.jamSelesai > m ? x.jamSelesai : m), "");
  const jalan = baris.filter((b) => b.status === "berlangsung");
  if (jalan.length > 0) return { keadaan: "berlangsung", dokter: jalan.length, sampai: akhir(jalan) };
  const akan = baris.find((b) => b.status === "akan"); // sudah urut jam mulai
  if (akan) return { keadaan: "akan", mulai: akan.jamMulai };
  return baris.length > 0 ? { keadaan: "selesai", sampai: akhir(baris) } : { keadaan: "tidakAda" };
}

// ── Loket admisi ───────────────────────────────────────────

export interface LoketHariIni {
  pos: string;
  kode: string;
  nama: string;
  huruf: string;
  tutup: boolean;
  menunggu: number;
  terlama: number | null;
  /** Nomor yang sedang dipanggil di loket ini, yang terakhir dipanggil dulu. */
  dipanggil: string[];
}

export interface RingkasanLoket {
  pos: { kode: string; nama: string; loket: LoketHariIni[] }[];
  /** Menunggu admisi tanpa loket (atau loketnya sudah dihapus): boleh dipanggil loket mana pun. */
  tanpaLoket: number;
}

export function loketHariIni(
  list: readonly AntreanRecord[],
  daftarPos: readonly PosConfig[],
  panggilan: Readonly<Record<string, PanggilanRef>>,
  sekarang: number,
): RingkasanLoket {
  const menunggu = penunggu(list, sekarang).filter((p) => p.rec.status === "MenungguAdmisi");
  // Loket yang memanggil bisa berbeda dari loket nomornya (membantu loket lain).
  const dipanggil = list
    .filter((r) => r.status === "DipanggilAdmisi")
    .toSorted((a, b) => (panggilan[b.kodebooking]?.calledAt ?? 0) - (panggilan[a.kodebooking]?.calledAt ?? 0));

  return {
    pos: daftarPos.map((p) => ({
      kode: p.kode,
      nama: p.nama,
      loket: p.loket.map((l) => {
        const ref = { pos: p.kode, loket: l.kode };
        const di = menunggu.filter((m) => samaLoket(m.rec.loket, ref));
        return {
          pos: p.kode,
          kode: l.kode,
          nama: l.nama,
          huruf: l.huruf,
          tutup: l.tutup === true,
          menunggu: di.length,
          terlama: di[0]?.menit ?? null,
          dipanggil: dipanggil.filter((r) => samaLoket(panggilan[r.kodebooking] ?? r.loket, ref)).map((r) => r.nomorAntrean),
        };
      }),
    })),
    tanpaLoket: menunggu.filter((m) => cariLoket(daftarPos, m.rec.loket) === null).length,
  };
}
