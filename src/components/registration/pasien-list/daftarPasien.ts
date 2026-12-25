import { searchPatients, type PatientListItemDTO, type SearchPatientsParams } from "@/lib/api/patients";
import { PER_HALAMAN, type SaringPenjamin, type SaringUbin, type Urut } from "./pasienListShared";

const MAKS_SEKALI = 50;

export interface SaringanPasien {
  kata: string;
  penjamin: SaringPenjamin;
  saring: SaringUbin;
  urut: Urut;
}

export interface DaftarPasien {
  kunci: string;
  items: PatientListItemDTO[];
  cursor: string | null;
  waktu: number;
}

export const SARINGAN_AWAL: SaringanPasien = { kata: "", penjamin: "semua", saring: "semua", urut: "terbaru" };

export const kunciDaftar = ({ kata, penjamin, saring, urut }: SaringanPasien): string =>
  [penjamin, saring, urut, kata].join("|");

const paramsDari = ({ kata, penjamin, saring, urut }: SaringanPasien): SearchPatientsParams => ({
  q: kata || undefined,
  penjamin: penjamin === "semua" ? undefined : penjamin,
  saring: saring === "semua" ? undefined : saring,
  urut,
  ringkas: "1",
});

export async function muatDaftar(saringan: SaringanPasien, lama: DaftarPasien | null, signal: AbortSignal): Promise<DaftarPasien> {
  const kunci = kunciDaftar(saringan);
  const jumlah = lama?.kunci === kunci ? Math.max(lama.items.length, PER_HALAMAN) : PER_HALAMAN;
  const params = paramsDari(saringan);
  const items: PatientListItemDTO[] = [];
  let cursor: string | null = null;
  do {
    const limit = Math.min(jumlah - items.length, MAKS_SEKALI);
    const halaman = await searchPatients({ ...params, limit, cursor: cursor ?? undefined }, signal);
    items.push(...halaman.items);
    cursor = halaman.cursor;
  } while (cursor && items.length < jumlah);
  return { kunci, items, cursor, waktu: Date.now() };
}

export async function muatLanjutan(saringan: SaringanPasien, daftar: DaftarPasien): Promise<DaftarPasien> {
  const { items, cursor } = await searchPatients({
    ...paramsDari(saringan),
    limit: PER_HALAMAN,
    cursor: daftar.cursor ?? undefined,
  });
  const ada = new Set(daftar.items.map((p) => p.id));
  return { ...daftar, items: [...daftar.items, ...items.filter((p) => !ada.has(p.id))], cursor };
}
