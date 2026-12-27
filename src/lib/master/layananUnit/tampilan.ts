import { berlakuDi, type JenisBaris } from "@/lib/master/layananUnit/berlaku";
import { ruanganTertaut, type Peta } from "@/lib/master/layananUnit/peta";
import { KATEGORI_CFG, KATEGORI_ORDER } from "@/lib/master/tindakanMock";
import type { BarisLayananDTO, RuanganLayananDTO } from "@/lib/schemas/master/layananUnit/matriks";

export interface KelompokLayanan {
  kategori: string;
  label: string;
  jenis: JenisBaris;
  baris: readonly BarisLayananDTO[];
}

export interface SaringanLayanan {
  kata: string;
  kategori: string | null;
  hanya: ReadonlySet<string> | null;
}

export interface RingkasanLayanan {
  tautan: number;
  barisKosong: string[];
  ruanganKosong: string[];
  perRuangan: ReadonlyMap<string, number>;
}

export const BARIS_TERBUKA_AWAL = 120;

const URUTAN: readonly string[] = [...KATEGORI_ORDER, "Laboratorium", "Radiologi"];

const labelKategori = (kategori: string): string =>
  (KATEGORI_CFG as Partial<Record<string, { label: string }>>)[kategori]?.label ?? kategori;

const urutKategori = (kategori: string): number => {
  const posisi = URUTAN.indexOf(kategori);
  return posisi < 0 ? URUTAN.length : posisi;
};

export function kelompokkan(baris: readonly BarisLayananDTO[]): KelompokLayanan[] {
  const kelompok = new Map<string, BarisLayananDTO[]>();
  for (const b of baris) {
    const isi = kelompok.get(b.kategori);
    if (isi) isi.push(b);
    else kelompok.set(b.kategori, [b]);
  }
  return [...kelompok]
    .map(([kategori, isi]) => ({ kategori, label: labelKategori(kategori), jenis: isi[0].jenis, baris: isi }))
    .sort((a, b) => urutKategori(a.kategori) - urutKategori(b.kategori));
}

export function saringBaris(baris: readonly BarisLayananDTO[], { kata, kategori, hanya }: SaringanLayanan): BarisLayananDTO[] {
  const dicari = kata.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return baris.filter((b) => {
    if (kategori && b.kategori !== kategori) return false;
    if (hanya && !hanya.has(b.id)) return false;
    const teks = `${b.nama} ${b.kode} ${b.keterangan ?? ""}`.toLowerCase();
    return dicari.every((k) => teks.includes(k));
  });
}

export function ruanganDipakai<R extends RuanganLayananDTO>(ruangan: readonly R[], kelompok: readonly KelompokLayanan[]): R[] {
  const jenis = new Set(kelompok.map((k) => k.jenis));
  const tertaut = new Set(kelompok.flatMap((k) => k.baris.flatMap((b) => b.ruanganIds)));
  return ruangan.filter((r) => tertaut.has(r.id) || [...jenis].some((j) => berlakuDi(j, r.tipe)));
}

export function ringkas(baris: readonly BarisLayananDTO[], ruangan: readonly RuanganLayananDTO[], peta: Peta): RingkasanLayanan {
  const perRuangan = new Map(ruangan.map((r) => [r.id, 0]));
  const barisKosong: string[] = [];
  let tautan = 0;
  for (const { id } of baris) {
    const tertaut = ruanganTertaut(peta, id);
    if (tertaut.size === 0) barisKosong.push(id);
    tautan += tertaut.size;
    for (const ruanganId of tertaut) perRuangan.set(ruanganId, (perRuangan.get(ruanganId) ?? 0) + 1);
  }
  const ruanganKosong = ruangan.filter((r) => perRuangan.get(r.id) === 0).map((r) => r.id);
  return { tautan, barisKosong, ruanganKosong, perRuangan };
}

export function terbukaAwal(kelompok: readonly KelompokLayanan[], maks = BARIS_TERBUKA_AWAL): ReadonlySet<string> {
  const terbuka = new Set<string>();
  let jumlah = 0;
  for (const { kategori, baris } of kelompok) {
    jumlah += baris.length;
    if (terbuka.size > 0 && jumlah > maks) break;
    terbuka.add(kategori);
  }
  return terbuka;
}
