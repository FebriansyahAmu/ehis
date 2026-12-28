import { berlakuDi, JENIS_FARMASI, JENIS_LAYANAN, type JenisBaris } from "@/lib/master/matriks/jenis";
import { ruanganTertaut, type Peta } from "@/lib/master/matriks/peta";
import { LABEL_TANDA } from "@/lib/master/matriks/tanda";
import { BMHP_KATEGORI_CFG, KATEGORI_BMHP_ORDER } from "@/lib/master/bmhpMock";
import { KATEGORI_OBAT_ORDER, OBAT_KATEGORI_CFG } from "@/lib/master/obatMock";
import { KATEGORI_CFG, KATEGORI_ORDER } from "@/lib/master/tindakanMock";
import type { BarisMatriksDTO, RuanganMatriksDTO } from "@/lib/schemas/master/matriks/matriks";

export interface KelompokBaris {
  kategori: string;
  label: string;
  jenis: JenisBaris;
  baris: readonly BarisMatriksDTO[];
}

export interface SaringanMatriks {
  kata: string;
  kategori: string | null;
  hanya: ReadonlySet<string> | null;
}

export interface RingkasanMatriks {
  tautan: number;
  barisKosong: string[];
  ruanganKosong: string[];
  perRuangan: ReadonlyMap<string, number>;
}

export const BARIS_TERBUKA_AWAL = 120;

interface KamusKategori {
  urutan: readonly string[];
  label: Partial<Record<string, { label: string }>>;
}

const TANPA_KAMUS: KamusKategori = { urutan: [], label: {} };

const KAMUS: Record<JenisBaris, KamusKategori> = {
  tindakan: { urutan: KATEGORI_ORDER, label: KATEGORI_CFG },
  lab: TANPA_KAMUS,
  rad: TANPA_KAMUS,
  obat: { urutan: KATEGORI_OBAT_ORDER, label: OBAT_KATEGORI_CFG },
  bmhp: { urutan: KATEGORI_BMHP_ORDER, label: BMHP_KATEGORI_CFG },
};

const URUTAN_JENIS = [...JENIS_LAYANAN, ...JENIS_FARMASI];

const posisiKategori = ({ jenis, kategori }: Pick<KelompokBaris, "jenis" | "kategori">): number => {
  const { urutan } = KAMUS[jenis];
  const posisi = urutan.indexOf(kategori);
  return posisi < 0 ? urutan.length : posisi;
};

const urutKelompok = (a: KelompokBaris, b: KelompokBaris): number =>
  URUTAN_JENIS.indexOf(a.jenis) - URUTAN_JENIS.indexOf(b.jenis) || posisiKategori(a) - posisiKategori(b);

export function kelompokkan(baris: readonly BarisMatriksDTO[]): KelompokBaris[] {
  const kelompok = new Map<string, BarisMatriksDTO[]>();
  for (const b of baris) {
    const isi = kelompok.get(b.kategori);
    if (isi) isi.push(b);
    else kelompok.set(b.kategori, [b]);
  }
  return [...kelompok]
    .map(([kategori, isi]) => ({ kategori, label: KAMUS[isi[0].jenis].label[kategori]?.label ?? kategori, jenis: isi[0].jenis, baris: isi }))
    .sort(urutKelompok);
}

export function saringBaris(baris: readonly BarisMatriksDTO[], { kata, kategori, hanya }: SaringanMatriks): BarisMatriksDTO[] {
  const dicari = kata.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return baris.filter((b) => {
    if (kategori && b.kategori !== kategori) return false;
    if (hanya && !hanya.has(b.id)) return false;
    const teks = [b.nama, b.kode, b.keterangan, ...b.tanda.map((t) => LABEL_TANDA[t])].join(" ").toLowerCase();
    return dicari.every((k) => teks.includes(k));
  });
}

export function ruanganDipakai<R extends RuanganMatriksDTO>(ruangan: readonly R[], kelompok: readonly KelompokBaris[]): R[] {
  const jenis = new Set(kelompok.map((k) => k.jenis));
  const tertaut = new Set(kelompok.flatMap((k) => k.baris.flatMap((b) => b.ruanganIds)));
  return ruangan.filter((r) => tertaut.has(r.id) || [...jenis].some((j) => berlakuDi(j, r.tipe)));
}

export function hanyaJenis<R extends RuanganMatriksDTO>({ baris, ruangan }: { baris: readonly BarisMatriksDTO[]; ruangan: readonly R[] }, jenis: JenisBaris) {
  const terpilih = baris.filter((b) => b.jenis === jenis);
  const tertaut = new Set(terpilih.flatMap((b) => b.ruanganIds));
  return { baris: terpilih, ruangan: ruangan.filter((r) => tertaut.has(r.id) || berlakuDi(jenis, r.tipe)) };
}

export function ringkas(baris: readonly BarisMatriksDTO[], ruangan: readonly RuanganMatriksDTO[], peta: Peta): RingkasanMatriks {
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

export function terbukaAwal(kelompok: readonly KelompokBaris[], maks = BARIS_TERBUKA_AWAL): ReadonlySet<string> {
  const terbuka = new Set<string>();
  let jumlah = 0;
  for (const { kategori, baris } of kelompok) {
    jumlah += baris.length;
    if (terbuka.size > 0 && jumlah > maks) break;
    terbuka.add(kategori);
  }
  return terbuka;
}
