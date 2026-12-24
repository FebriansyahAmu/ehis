import { lamaTanpaNomor } from "@/lib/antrean/farmasi/antreanFarmasi";
import { perluKirimUlang, terlambatKirim } from "@/lib/antrean/monitoring/monitoring";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { pilahTindakLanjut, type BelumSelesai } from "@/lib/kunjungan/belumSelesai";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { penunggu, type Penunggu } from "./menunggu";

const DIPANGGIL: readonly StatusAntrean[] = ["DipanggilAdmisi", "DipanggilPoli", "DipanggilFarmasi"];

export interface LoketTanpaPetugas {
  nama: string;
  huruf: string | null;
  menunggu: number;
}

export type Perhatian = { nada: "rose" | "amber" } & (
  | { jenis: "tanpaLoket" }
  | { jenis: "tungguLama"; batas: 30 | 60; jumlah: number; terlama: Penunggu }
  | { jenis: "kirimBpjs"; gagal: number; terlambat: number; nomor: string[] }
  | { jenis: "loketKosong"; loket: LoketTanpaPetugas[] }
  | { jenis: "belumDatang"; antrean: AntreanDTO[] }
  | { jenis: "tanpaNomorFarmasi"; nomor: string[] }
  | { jenis: "bookingLewat"; nomor: string[] }
  | { jenis: "belumSelesai"; menungguDokter: number; tidakDilayani: number; lebih: boolean; halaman: string }
);

export interface SumberPerhatian {
  daftar: readonly AntreanDTO[];
  pos: readonly PosDTO[] | null;
  sesi: readonly SesiLoketDTO[] | null;
  belumSelesai: (BelumSelesai & { halaman: string }) | null;
  lihatKiriman: boolean;
  sekarang: number;
}

const nomorDari = (daftar: readonly AntreanDTO[]): string[] => daftar.map(nomorTampil);

function tanpaLoket({ pos }: SumberPerhatian): Perhatian | null {
  const adaYangMenerima = pos === null || pos.some((p) => p.loket.some((l) => l.terimaNomor));
  return adaYangMenerima ? null : { jenis: "tanpaLoket", nada: "rose" };
}

function tungguLama({ daftar, sekarang }: SumberPerhatian): Perhatian | null {
  const menunggu = penunggu(daftar, sekarang);
  const terlama = menunggu[0];
  if (!terlama || terlama.menit < 30) return null;
  const batas = terlama.menit >= 60 ? 60 : 30;
  return {
    jenis: "tungguLama",
    nada: batas === 60 ? "rose" : "amber",
    batas,
    jumlah: menunggu.filter((p) => p.menit >= batas).length,
    terlama,
  };
}

function kirimBpjs({ daftar, lihatKiriman, sekarang }: SumberPerhatian): Perhatian | null {
  if (!lihatKiriman) return null;
  const perAntrean = daftar.map((a) => ({
    nomor: nomorTampil(a),
    gagal: a.tasks.filter(perluKirimUlang).length,
    terlambat: a.tasks.filter((t) => terlambatKirim(t, sekarang)).length,
  }));
  const gagal = perAntrean.reduce((n, a) => n + a.gagal, 0);
  const terlambat = perAntrean.reduce((n, a) => n + a.terlambat, 0);
  if (gagal + terlambat === 0) return null;
  const terkena = perAntrean.filter((a) => (gagal > 0 ? a.gagal : a.terlambat) > 0);
  return {
    jenis: "kirimBpjs",
    nada: gagal > 0 ? "rose" : "amber",
    gagal,
    terlambat,
    nomor: terkena.map((a) => a.nomor),
  };
}

function loketKosong({ daftar, sesi }: SumberPerhatian): Perhatian | null {
  if (sesi === null) return null;
  const dibuka = new Set(sesi.map((s) => s.loket.id));
  const kosong = new Map<string, LoketTanpaPetugas>();
  for (const { status, loket } of daftar) {
    if (status !== "MenungguAdmisi" || loket === null || dibuka.has(loket.id)) continue;
    const { nama, huruf } = loket;
    kosong.set(loket.id, { nama, huruf, menunggu: (kosong.get(loket.id)?.menunggu ?? 0) + 1 });
  }
  return kosong.size > 0 ? { jenis: "loketKosong", nada: "amber", loket: [...kosong.values()] } : null;
}

function belumDatang({ daftar }: SumberPerhatian): Perhatian | null {
  const antrean = daftar
    .filter((a) => DIPANGGIL.includes(a.status) && a.panggilanKe > 1)
    .toSorted((a, b) => b.panggilanKe - a.panggilanKe);
  return antrean.length > 0 ? { jenis: "belumDatang", nada: "amber", antrean } : null;
}

function tanpaNomorFarmasi({ daftar, sekarang }: SumberPerhatian): Perhatian | null {
  const tertahan = lamaTanpaNomor(daftar, sekarang);
  return tertahan.length > 0 ? { jenis: "tanpaNomorFarmasi", nada: "amber", nomor: nomorDari(tertahan) } : null;
}

function bookingLewat({ daftar, sekarang }: SumberPerhatian): Perhatian | null {
  const lewat = daftar.filter(
    (a) => a.status === "Booked" && a.estimasiAt !== null && Date.parse(a.estimasiAt) < sekarang,
  );
  return lewat.length > 0 ? { jenis: "bookingLewat", nada: "amber", nomor: nomorDari(lewat) } : null;
}

function kunjunganBelumSelesai({ belumSelesai }: SumberPerhatian): Perhatian | null {
  if (!belumSelesai || belumSelesai.daftar.length === 0) return null;
  const { daftar, lebih, halaman } = belumSelesai;
  const { selesaikan, batalkan } = pilahTindakLanjut(daftar);
  return {
    jenis: "belumSelesai",
    nada: "amber",
    menungguDokter: selesaikan.length,
    tidakDilayani: batalkan.length,
    lebih,
    halaman,
  };
}

const PEMERIKSAAN = [
  tanpaLoket,
  tungguLama,
  kirimBpjs,
  loketKosong,
  belumDatang,
  tanpaNomorFarmasi,
  bookingLewat,
  kunjunganBelumSelesai,
];

export const perluPerhatian = (sumber: SumberPerhatian): Perhatian[] =>
  PEMERIKSAAN.map((periksa) => periksa(sumber))
    .filter((p) => p !== null)
    .sort((a, b) => Number(b.nada === "rose") - Number(a.nada === "rose"));
