import { useSyncExternalStore } from "react";
import { samaIsi } from "./gabungIsian";

export interface Draf<T> {
  isi: T;
  pada: number;
}

export interface TempatDraf {
  tab: string;
  pemilik?: string;
}

export interface RingkasanDraf extends TempatDraf {
  kunci: string;
  subjek: string;
  nama: string;
}

export interface JenisDraf<T> {
  nama: string;
  kunci: (subjek: string) => string;
  baca: (subjek: string) => Draf<T> | null;
  tulis: (subjek: string, tempat: TempatDraf, isi: T, pada?: number) => void;
  buang: (subjek: string) => void;
}

export type AcuanDraf = Pick<JenisDraf<unknown>, "kunci" | "baca" | "buang">;

type Simpanan = RingkasanDraf & Draf<unknown>;

const KOSONG: readonly RingkasanDraf[] = [];
const semua = new Map<string, Simpanan>();
const pendengar = new Set<() => void>();
let daftar = KOSONG;

const tahanTutup = (e: BeforeUnloadEvent) => e.preventDefault();

function kabari(): void {
  daftar = [...semua.values()].map(({ kunci, subjek, tab, nama, pemilik }) => ({ kunci, subjek, tab, nama, pemilik }));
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
    tulis: (subjek, { tab, pemilik }, isi, pada) => {
      const kunci = kunciDari(subjek);
      const lama = semua.get(kunci);
      const waktuLama = lama && samaIsi(lama.isi, isi) ? lama.pada : undefined;
      semua.set(kunci, { kunci, subjek, tab, pemilik, nama, isi, pada: pada ?? waktuLama ?? Date.now() });
      if (lama?.tab !== tab || lama.pemilik !== pemilik) kabari();
    },
    buang: (subjek) => buangKunci(kunciDari(subjek)),
  };
}

export const daftarDraf = (): readonly RingkasanDraf[] => daftar;

export const sebutDraf = ({ nama, pemilik }: RingkasanDraf): string => (pemilik ? `${nama}, ${pemilik}` : nama);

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

export const useDrafSejenis = (jenis: readonly AcuanDraf[]): RingkasanDraf[] =>
  useDaftarDraf().filter(({ kunci, subjek }) => jenis.some((j) => j.kunci(subjek) === kunci));
