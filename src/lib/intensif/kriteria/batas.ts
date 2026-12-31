import { ANGKA, KEADAAN, type KodeAngka, type KodeKeadaan, type KodeParameter } from "./parameter";

export const BANDING_SATU = ["<", "≤", ">", "≥"] as const;
export const BANDING_DUA = ["luar", "antara"] as const;
export const BANDING_KEADAAN = ["ada", "tidak"] as const;
type BandingSatu = (typeof BANDING_SATU)[number];
export type BandingAngka = BandingSatu | (typeof BANDING_DUA)[number];

export const LABEL_BANDING: Record<BandingAngka, string> = {
  "<": "Kurang dari",
  "≤": "Paling banyak",
  ">": "Lebih dari",
  "≥": "Paling sedikit",
  luar: "Di luar rentang",
  antara: "Di dalam rentang",
};

export type Batas =
  | { banding: BandingSatu; parameter: KodeAngka; nilai: number }
  | { banding: (typeof BANDING_DUA)[number]; parameter: KodeAngka; nilai: number; sampai: number }
  | { banding: (typeof BANDING_KEADAAN)[number]; parameter: KodeKeadaan };

export interface Rentang {
  min: number;
  max: number;
}

export interface Ukuran {
  nilai: number | Rentang | boolean | null;
  teks: string;
  waktu: string | null;
  asal: string;
}

export type DataPasien = Partial<Record<KodeParameter, Ukuran>>;

export type Usulan = "terpenuhi" | "tidak" | "lama" | "tak-terbaca" | "tanpa-data";

const JAM_BERLAKU = 24;
const JAM_MS = 3_600_000;

const BANDINGKAN: Record<BandingSatu, (x: number, batas: number) => boolean> = {
  "<": (x, batas) => x < batas,
  "≤": (x, batas) => x <= batas,
  ">": (x, batas) => x > batas,
  "≥": (x, batas) => x >= batas,
};

const desimal = (n: number): string => n.toLocaleString("id-ID", { maximumFractionDigits: 3 });

export const duaBatas = (banding: string): banding is (typeof BANDING_DUA)[number] => (BANDING_DUA as readonly string[]).includes(banding);

export function tulisBatas(batas: Batas): string {
  if (!("nilai" in batas)) return KEADAAN[batas.parameter][batas.banding];
  const { label, satuan } = ANGKA[batas.parameter];
  const nilai = desimal(batas.nilai);
  const akhiran = satuan && ` ${satuan}`;
  if (!("sampai" in batas)) return `${label} ${batas.banding} ${nilai}${akhiran}`;
  const sampai = desimal(batas.sampai);
  return batas.banding === "luar" ? `${label} < ${nilai} atau > ${sampai}${akhiran}` : `${label} ${nilai}–${sampai}${akhiran}`;
}

function serentak<T>(baca: (x: number) => T, { min, max }: Rentang): T | null {
  const awal = baca(min);
  return awal === baca(max) ? awal : null;
}

function memenuhi(batas: Batas, nilai: Ukuran["nilai"]): boolean | null {
  if (nilai === null) return null;
  if (!("nilai" in batas)) return nilai === (batas.banding === "ada");
  if (typeof nilai === "boolean") return null;
  const rentang = typeof nilai === "number" ? { min: nilai, max: nilai } : nilai;
  if (!("sampai" in batas)) return serentak((x) => BANDINGKAN[batas.banding](x, batas.nilai), rentang);
  const letak = serentak((x) => (x < batas.nilai ? "bawah" : x > batas.sampai ? "atas" : "dalam"), rentang);
  return letak === null ? null : (letak === "dalam") === (batas.banding === "antara");
}

export function usulkan(batas: Batas, data: DataPasien, kini: Date): Usulan {
  const ukuran = data[batas.parameter];
  if (!ukuran) return "tanpa-data";
  if (ukuran.waktu && kini.getTime() - Date.parse(ukuran.waktu) > JAM_BERLAKU * JAM_MS) return "lama";
  const cocok = memenuhi(batas, ukuran.nilai);
  if (cocok === null) return "tak-terbaca";
  return cocok ? "terpenuhi" : "tidak";
}
