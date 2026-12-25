import { useSyncExternalStore } from "react";

export interface Draf<T> {
  isi: T;
  pada: number;
}

export interface RingkasanDraf {
  kunci: string;
  tab: string;
  nama: string;
}

export interface JenisDraf<T> {
  nama: string;
  kunci: (subjek: string) => string;
  baca: (subjek: string) => Draf<T> | null;
  tulis: (subjek: string, tab: string, isi: T) => void;
  buang: (subjek: string) => void;
}

interface Simpanan extends RingkasanDraf, Draf<unknown> {
  subjek: string;
}

const KOSONG: readonly RingkasanDraf[] = [];
const semua = new Map<string, Simpanan>();
const pendengar = new Set<() => void>();
let daftar = KOSONG;

const tahanTutup = (e: BeforeUnloadEvent) => e.preventDefault();

function kabari(): void {
  daftar = [...semua.values()].map(({ kunci, tab, nama }) => ({ kunci, tab, nama }));
  if (daftar.length > 0) window.addEventListener("beforeunload", tahanTutup);
  else window.removeEventListener("beforeunload", tahanTutup);
  pendengar.forEach((beritahu) => beritahu());
}

function buangKunci(kunci: string): void {
  if (semua.delete(kunci)) kabari();
}

export function jenisDraf<T>(jenis: string, nama: string): JenisDraf<T> {
  const kunciDari = (subjek: string) => `${jenis}:${subjek}`;

  return {
    nama,
    kunci: kunciDari,
    baca: (subjek) => (semua.get(kunciDari(subjek)) as Draf<T> | undefined) ?? null,
    tulis: (subjek, tab, isi) => {
      const kunci = kunciDari(subjek);
      const lama = semua.get(kunci);
      const tetap = lama && JSON.stringify(lama.isi) === JSON.stringify(isi);
      semua.set(kunci, { kunci, subjek, tab, nama, isi, pada: tetap ? lama.pada : Date.now() });
      if (lama?.tab !== tab) kabari();
    },
    buang: (subjek) => buangKunci(kunciDari(subjek)),
  };
}

export const daftarDraf = (): readonly RingkasanDraf[] => daftar;

export function buangDrafTab(kunciTab: readonly string[]): void {
  daftar.filter((d) => kunciTab.includes(d.tab)).forEach((d) => buangKunci(d.kunci));
}

export function buangDrafSubjek(subjek: string): void {
  [...semua.values()].filter((d) => d.subjek === subjek).forEach((d) => buangKunci(d.kunci));
}

function langganan(beritahu: () => void): () => void {
  pendengar.add(beritahu);
  return () => pendengar.delete(beritahu);
}

export const useDaftarDraf = (): readonly RingkasanDraf[] => useSyncExternalStore(langganan, daftarDraf, () => KOSONG);

export const useAdaDraf = <T>(jenis: JenisDraf<T>, subjek: string): boolean =>
  useDaftarDraf().some((d) => d.kunci === jenis.kunci(subjek));
