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

export type AsalCairan = "Terapi" | "MAR";

export interface CairanTercatat {
  kategori: string;
  pada: number;
  volume: number;
  asal: AsalCairan | null;
}

interface TerapiTertinggal {
  jenis: "Infus" | "Transfusi";
  diberikan: number | null;
  tercatat: number;
}

export type BelumTercatat = TerapiTertinggal | { jenis: "Obat"; nama: string[] };

interface Rentang {
  mulai: number;
  akhir: number;
}

const berurutan = (catatan: readonly CatatanPemberian[]): CatatanPemberian[] => catatan.toSorted((a, b) => a.pada - b.pada);
const jumlah = (angka: readonly number[]): number => angka.reduce((total, n) => total + n, 0);

const tercatatSejak = (entri: readonly CairanTercatat[], kategori: string, { mulai, akhir }: Rentang): number =>
  jumlah(entri.filter((e) => e.kategori === kategori && e.asal !== "MAR" && e.pada >= mulai && e.pada <= akhir).map(({ volume }) => volume));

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

function infusTertinggal(terapi: readonly TerapiMasuk[], entri: readonly CairanTercatat[], rentang: Rentang): TerapiTertinggal[] {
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

function transfusiTertinggal(terapi: readonly TerapiMasuk[], entri: readonly CairanTercatat[], rentang: Rentang): TerapiTertinggal[] {
  const kantong = terapi.filter(({ jenis }) => jenis === "Transfusi").flatMap(({ catatan }) => kantongSelesai(catatan, rentang));
  if (kantong.length === 0) return [];
  const diketahui = kantong.flatMap(({ volume }) => volume ?? []);
  const diberikan = jumlah(diketahui);
  const tercatat = tercatatSejak(entri, "Transfusi", { ...rentang, mulai: Math.min(...kantong.map((k) => k.mulai)) });
  if (tercatat > 0 && diberikan - tercatat <= TOLERANSI_ML) return [];
  return [{ jenis: "Transfusi", diberikan: diketahui.length === kantong.length ? diberikan : null, tercatat }];
}

export const belumTercatat = (
  terapi: readonly TerapiMasuk[], entri: readonly CairanTercatat[], rentang: Rentang, obat: readonly string[],
): BelumTercatat[] => [
  ...infusTertinggal(terapi, entri, rentang),
  ...transfusiTertinggal(terapi, entri, rentang),
  ...(obat.length > 0 ? [{ jenis: "Obat" as const, nama: [...new Set(obat)] }] : []),
];

export interface UsulanVolume {
  sejak: number;
  volume: number | null;
  laju: number;
}

interface SaatCatat {
  hingga: number | null;
  awalHari: number;
  sampai: number;
}

export function usulanVolume({ jenis, catatan }: TerapiMasuk, { hingga, awalHari, sampai }: SaatCatat): UsulanVolume | null {
  const mulaiPertama = berurutan(catatan).find((c) => c.jenis === "Mulai")?.pada;
  if (mulaiPertama === undefined || mulaiPertama > sampai) return null;
  const lanjutan = hingga !== null && hingga >= awalHari - TOLERANSI_JAM * JAM_MS;
  const sejak = Math.max(lanjutan ? hingga : awalHari, mulaiPertama);
  if (sejak >= sampai) return { sejak, volume: null, laju: 0 };
  if (jenis === "Cairan") {
    const { volume, laju } = infusMasuk(catatan, { mulai: sejak, akhir: sampai });
    const bulat = Math.round(volume);
    return bulat > 0 || laju > 0 ? { sejak, volume: bulat || null, laju } : null;
  }
  const kantong = kantongSelesai(catatan, { mulai: lanjutan ? hingga + 1 : awalHari, akhir: sampai });
  if (kantong.length === 0) return null;
  const diketahui = kantong.flatMap(({ volume }) => volume ?? []);
  return { sejak: Math.max(sejak, kantong[0].mulai), volume: diketahui.length === kantong.length ? jumlah(diketahui) : null, laju: 0 };
}
