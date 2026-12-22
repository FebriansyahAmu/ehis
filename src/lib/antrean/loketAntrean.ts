// Antrean per loket admisi: tiap loket punya huruf struk sendiri (Loket 1 → A-01, Loket 2 → B-01).
// Murni: daftar pos dan antrean dikirim pemanggil.

import type { LoketRef, PosAntrian } from "./loketMock";
import type { AntreanRecord, AntreanStatus, CaraBayar, LoketAntrean } from "./types";

/** Pasien baru dari anjungan dibagi ke pos menurut kelompoknya. */
export type KelompokPasien = CaraBayar | "Prioritas";
export const KELOMPOK: readonly KelompokPasien[] = ["BPJS", "Umum", "Prioritas"];

export interface PosConfig extends PosAntrian {
  /** kode poli yang dilayani pos ini (mapping ke POLI_ONSITE). */
  poli: string[];
  /** Pasien baru dari anjungan yang nomornya masuk ke loket-loket pos ini. */
  pasienBaru: KelompokPasien[];
}

export interface TempatLoket {
  pos: PosConfig;
  loket: LoketRef;
}

// ── Nomor struk ────────────────────────────────────────────

/** "A" + 1 → "A-01". Huruf loket 1–2 huruf, kode poli 3 huruf, jadi keduanya tidak pernah sama. */
export const formatNomor = (awalan: string, angka: number) => `${awalan}-${String(angka).padStart(2, "0")}`;

const hurufKe = (i: number): string => (i < 26 ? "" : hurufKe(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

/** Huruf pertama yang belum dipakai loket mana pun: A sampai Z, lalu AA, AB, dst. */
export function hurufKosong(terpakai: readonly string[]): string {
  let i = 0;
  while (terpakai.includes(hurufKe(i))) i += 1;
  return hurufKe(i);
}

/** Ketikan → huruf struk: huruf besar, paling banyak dua. */
export const rapikanHuruf = (teks: string) => teks.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();

// ── Loket ──────────────────────────────────────────────────

export const samaLoket = (a: LoketAntrean | undefined, b: LoketAntrean | undefined) => a?.pos === b?.pos && a?.loket === b?.loket;

/** null = tidak ditempatkan, atau loketnya sudah dihapus di Pengaturan. */
export function cariLoket(daftarPos: readonly PosConfig[], ref: LoketAntrean | undefined): TempatLoket | null {
  const pos = daftarPos.find((p) => p.kode === ref?.pos);
  const loket = pos?.loket.find((l) => l.kode === ref?.loket);
  return pos && loket ? { pos, loket } : null;
}

const loketTerbuka = (daftarPos: readonly PosConfig[]): TempatLoket[] =>
  daftarPos.flatMap((pos) => pos.loket.filter((l) => !l.tutup).map((loket) => ({ pos, loket })));

/** Ada loket yang menerima nomor untuk kelompok ini (tanpa kelompok: loket mana pun). */
export const adaLoket = (daftarPos: readonly PosConfig[], kelompok?: KelompokPasien) =>
  loketTerbuka(daftarPos).some((t) => kelompok === undefined || t.pos.pasienBaru.includes(kelompok));

const MASIH_DI_LOKET: readonly AntreanStatus[] = ["MenungguAdmisi", "DipanggilAdmisi", "DilayaniAdmisi"];

/**
 * Loket untuk nomor baru: yang antreannya paling pendek di pos kelompoknya. Bila pos itu tidak menerima
 * nomor, dipakai loket lain (loket prioritas paling akhir). null = semua loket tutup.
 */
export function pilihLoket(daftarPos: readonly PosConfig[], kelompok: KelompokPasien, antrean: readonly AntreanRecord[]): TempatLoket | null {
  const terbuka = loketTerbuka(daftarPos);
  const calon = [
    terbuka.filter((t) => t.pos.pasienBaru.includes(kelompok)),
    terbuka.filter((t) => !t.pos.pasienBaru.includes("Prioritas")),
    terbuka,
  ].find((c) => c.length > 0) ?? [];
  const panjang = ({ pos, loket }: TempatLoket) =>
    antrean.filter((r) => MASIH_DI_LOKET.includes(r.status) && samaLoket(r.loket, { pos: pos.kode, loket: loket.kode })).length;
  return calon.map((t) => ({ t, n: panjang(t) })).sort((a, b) => a.n - b.n)[0]?.t ?? null;
}

// ── Memanggil ──────────────────────────────────────────────

export interface GiliranLoket {
  /** Yang menunggu di antrean loket ini. */
  milik: AntreanRecord[];
  berikutnya: AntreanRecord | null;
  /** Nama loket yang antreannya dibantu, saat antrean loket ini sudah kosong. */
  bantu: string | null;
}

/** Giliran satu loket. `menunggu` sudah urut dari yang paling lama; nomor tanpa loket boleh dipanggil loket mana pun. */
export function giliranLoket(menunggu: readonly AntreanRecord[], sesi: LoketAntrean, daftarPos: readonly PosConfig[]): GiliranLoket {
  const milik = menunggu.filter((r) => samaLoket(r.loket, sesi) || cariLoket(daftarPos, r.loket) === null);
  if (milik.length > 0) return { milik, berikutnya: milik[0], bantu: null };
  const teman = menunggu.find((r) => r.loket?.pos === sesi.pos);
  return { milik, berikutnya: teman ?? null, bantu: teman ? (cariLoket(daftarPos, teman.loket)?.loket.nama ?? null) : null };
}
