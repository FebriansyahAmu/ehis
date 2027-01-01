import { menutup } from "@/lib/terapi/aturanTerapi";
import type { JenisCatatan } from "@/lib/terapi/katalogTerapi";

const JAM_MS = 3_600_000;
const TOLERANSI_JAM = 2;
const TOLERANSI_ML = 50;

export interface CatatanPemberian {
  jenis: JenisCatatan;
  pada: number;
  nilai: number | null;
}

export interface TerapiMasuk {
  jenis: "Cairan" | "Transfusi";
  catatan: readonly CatatanPemberian[];
}

export interface CairanTercatat {
  kategori: string;
  pada: number;
  volume: number;
}

export interface BelumTercatat {
  jenis: "Infus" | "Transfusi";
  diberikan: number | null;
  tercatat: number;
}

interface Rentang {
  mulai: number;
  akhir: number;
}

const berurutan = (catatan: readonly CatatanPemberian[]): CatatanPemberian[] => catatan.toSorted((a, b) => a.pada - b.pada);
const jumlah = (angka: readonly number[]): number => angka.reduce((total, n) => total + n, 0);

const tercatatSejak = (entri: readonly CairanTercatat[], kategori: string, { mulai, akhir }: Rentang): number =>
  jumlah(entri.filter((e) => e.kategori === kategori && e.pada >= mulai && e.pada <= akhir).map(({ volume }) => volume));

function infusMasuk(catatan: readonly CatatanPemberian[], { mulai, akhir }: Rentang): { volume: number; laju: number } {
  let [volume, laju, sejak] = [0, 0, mulai];
  const mengalirHingga = (pada: number) => {
    const sampai = Math.max(pada, mulai);
    volume += (laju * (sampai - sejak)) / JAM_MS;
    sejak = sampai;
  };
  for (const { jenis, pada, nilai } of berurutan(catatan).filter((c) => c.pada <= akhir)) {
    mengalirHingga(pada);
    laju = menutup(jenis) ? 0 : nilai ?? laju;
  }
  mengalirHingga(akhir);
  return { volume, laju };
}

function infusTertinggal(terapi: readonly TerapiMasuk[], entri: readonly CairanTercatat[], rentang: Rentang): BelumTercatat[] {
  const infus = terapi.filter(({ jenis }) => jenis === "Cairan").map(({ catatan }) => infusMasuk(catatan, rentang));
  const diberikan = Math.round(jumlah(infus.map(({ volume }) => volume)));
  const tercatat = tercatatSejak(entri, "IV", rentang);
  const toleransi = Math.max(TOLERANSI_ML, TOLERANSI_JAM * jumlah(infus.map(({ laju }) => laju)));
  return diberikan - tercatat > toleransi ? [{ jenis: "Infus", diberikan, tercatat }] : [];
}

function kantongSelesai(catatan: readonly CatatanPemberian[], { mulai, akhir }: Rentang): { mulai: number; volume: number | null }[] {
  let dimulai = mulai;
  return berurutan(catatan).flatMap(({ jenis, pada, nilai }) => {
    if (jenis === "Mulai") dimulai = pada;
    return menutup(jenis) && pada >= mulai && pada <= akhir ? [{ mulai: dimulai, volume: nilai }] : [];
  });
}

function transfusiTertinggal(terapi: readonly TerapiMasuk[], entri: readonly CairanTercatat[], rentang: Rentang): BelumTercatat[] {
  const kantong = terapi.filter(({ jenis }) => jenis === "Transfusi").flatMap(({ catatan }) => kantongSelesai(catatan, rentang));
  if (kantong.length === 0) return [];
  const diketahui = kantong.flatMap(({ volume }) => volume ?? []);
  const diberikan = jumlah(diketahui);
  const tercatat = tercatatSejak(entri, "Transfusi", { ...rentang, mulai: Math.min(...kantong.map((k) => k.mulai)) });
  if (tercatat > 0 && diberikan - tercatat <= TOLERANSI_ML) return [];
  return [{ jenis: "Transfusi", diberikan: diketahui.length === kantong.length ? diberikan : null, tercatat }];
}

export const belumTercatat = (terapi: readonly TerapiMasuk[], entri: readonly CairanTercatat[], rentang: Rentang): BelumTercatat[] => [
  ...infusTertinggal(terapi, entri, rentang),
  ...transfusiTertinggal(terapi, entri, rentang),
];
