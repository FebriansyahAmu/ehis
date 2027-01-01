import { UDARA_RUANG } from "./oksigen";
import type { Pengukuran } from "./parameter";

export type TingkatNews2 = "rendah" | "sedang" | "tinggi";

export type HasilNews2 =
  | { keadaan: "anak" }
  | { keadaan: "kurang"; kurang: string[] }
  | { keadaan: "ada"; skor: number; tingkat: TingkatNews2 };

const UMUR_TERENDAH = 16;

type Pita = readonly (readonly [sampai: number, poin: number])[];

const PITA = {
  respirasi: [[8, 3], [11, 1], [20, 0], [24, 2], [Infinity, 3]],
  spo2: [[91, 3], [93, 2], [95, 1], [Infinity, 0]],
  tdSistolik: [[90, 3], [100, 2], [110, 1], [219, 0], [Infinity, 3]],
  nadi: [[40, 3], [50, 1], [90, 0], [110, 1], [130, 2], [Infinity, 3]],
  suhu: [[35, 3], [36, 1], [38, 0], [39, 1], [Infinity, 2]],
} as const satisfies Record<string, Pita>;

const NAMA: Record<keyof typeof PITA, string> = {
  respirasi: "laju napas", spo2: "SpO₂", tdSistolik: "sistolik", nadi: "nadi", suhu: "suhu",
};

const POIN_KESADARAN_MENURUN = 3;
const POIN_OKSIGEN = 2;
const SKOR_TINGGI = 7;
const SKOR_SEDANG = 5;

const poinPita = (nilai: number, pita: Pita): number => pita.find(([sampai]) => nilai <= sampai)?.[1] ?? 0;

const tingkatDari = (skor: number, poin: readonly number[]): TingkatNews2 => {
  if (skor >= SKOR_TINGGI) return "tinggi";
  return skor >= SKOR_SEDANG || poin.includes(3) ? "sedang" : "rendah";
};

interface BahanNews2 extends Pick<Pengukuran, "vitalSigns" | "statusKesadaran"> {
  pantau?: { fio2: number | null } | null;
}

export function hitungNews2({ vitalSigns, statusKesadaran, pantau }: BahanNews2, umurTahun: number | null): HasilNews2 {
  if (umurTahun !== null && umurTahun < UMUR_TERENDAH) return { keadaan: "anak" };
  const ukuran = Object.keys(PITA) as (keyof typeof PITA)[];
  const kurang = ukuran.filter((u) => !Number.isFinite(vitalSigns[u])).map((u) => NAMA[u]);
  if (statusKesadaran === null) kurang.push("kesadaran");
  if (pantau?.fio2 === null) kurang.push("FiO₂");
  if (kurang.length > 0) return { keadaan: "kurang", kurang };
  const poin = [
    ...ukuran.map((u) => poinPita(vitalSigns[u] ?? 0, PITA[u])),
    statusKesadaran === "Compos_Mentis" ? 0 : POIN_KESADARAN_MENURUN,
    (pantau?.fio2 ?? UDARA_RUANG) > UDARA_RUANG ? POIN_OKSIGEN : 0,
  ];
  const skor = poin.reduce((a, b) => a + b, 0);
  return { keadaan: "ada", skor, tingkat: tingkatDari(skor, poin) };
}
