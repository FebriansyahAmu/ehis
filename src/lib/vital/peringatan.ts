import type { UkuranTampil } from "./bacaan";
import { arahDari, arahJarang, type ArahNilai, type KelompokUmur, type Rentang } from "./batas";
import { totalGcs } from "./gcs";
import type { Pengukuran, StatusKesadaran } from "./parameter";

export type Tingkat = "normal" | "waspada" | "kritis" | "netral" | "kosong";
export type Arah = ArahNilai | "Menurun";

export interface Peringatan {
  tingkat: Tingkat;
  arah: Arah | null;
}

type UkuranAngka = "sistolik" | "diastolik" | "nadi" | "respirasi" | "suhu" | "spo2" | "gcs" | "skalaNyeri";
export type BatasPeringatan = Record<UkuranAngka, { waspada: Rentang; kritis: Rentang }>;

const BEBAS: Rentang = [-Infinity, Infinity];

const UMUM: Pick<BatasPeringatan, "spo2" | "gcs" | "skalaNyeri"> = {
  spo2: { waspada: [95, 100], kritis: [90, 100] },
  gcs: { waspada: [13, 15], kritis: [9, 15] },
  skalaNyeri: { waspada: [0, 3], kritis: [0, 6] },
};

export const BATAS_KEPALA: BatasPeringatan = {
  ...UMUM,
  sistolik: { waspada: [90, 140], kritis: [80, 180] },
  diastolik: { waspada: [60, 90], kritis: [50, 120] },
  nadi: { waspada: [60, 100], kritis: [40, 130] },
  respirasi: { waspada: [12, 20], kritis: [8, 30] },
  suhu: { waspada: [36, 37.5], kritis: [35, 39.5] },
};

export const BATAS_TAB: BatasPeringatan = {
  ...UMUM,
  sistolik: { waspada: [90, 140], kritis: [90, Infinity] },
  diastolik: { waspada: [60, 90], kritis: [60, Infinity] },
  nadi: { waspada: [60, 100], kritis: [50, 120] },
  respirasi: { waspada: [10, 20], kritis: [10, 30] },
  suhu: { waspada: [35, 37.4], kritis: [35, 38.9] },
};

export const BATAS_FISIK: BatasPeringatan = {
  sistolik: { waspada: [90, 179], kritis: BEBAS },
  diastolik: { waspada: BEBAS, kritis: BEBAS },
  nadi: { waspada: [50, 120], kritis: BEBAS },
  respirasi: { waspada: [10, 24], kritis: BEBAS },
  suhu: { waspada: [36, 37.9], kritis: BEBAS },
  spo2: { waspada: [94, 100], kritis: BEBAS },
  gcs: { waspada: [15, 15], kritis: BEBAS },
  skalaNyeri: { waspada: BEBAS, kritis: BEBAS },
};

const MENURUT_UMUR = {
  td: ["tdSistolik", "tdDiastolik"],
  nadi: ["nadi"],
  respirasi: ["respirasi"],
} as const satisfies Partial<Record<UkuranTampil, readonly (keyof Pengukuran["vitalSigns"])[]>>;

const KOSONG: Peringatan = { tingkat: "kosong", arah: null };
const URUTAN: readonly Tingkat[] = ["kosong", "netral", "normal", "waspada", "kritis"];
const KESADARAN_BERAT: readonly StatusKesadaran[] = ["Sopor", "Koma"];

function nilaiAngka(nilai: number | null, { waspada, kritis }: BatasPeringatan[UkuranAngka]): Peringatan {
  if (nilai === null) return KOSONG;
  const berat = arahDari(nilai, kritis);
  const arah = berat ?? arahDari(nilai, waspada);
  return { tingkat: berat ? "kritis" : arah ? "waspada" : "normal", arah };
}

const terberat = (a: Peringatan, b: Peringatan): Peringatan => (URUTAN.indexOf(b.tingkat) > URUTAN.indexOf(a.tingkat) ? b : a);

function nilaiKesadaran(status: StatusKesadaran | null): Peringatan {
  if (status === null) return KOSONG;
  if (status === "Compos_Mentis") return { tingkat: "normal", arah: null };
  return { tingkat: KESADARAN_BERAT.includes(status) ? "kritis" : "waspada", arah: "Menurun" };
}

function nilaiBelumDewasa(ukuran: keyof typeof MENURUT_UMUR, v: Pengukuran["vitalSigns"], kelompok: KelompokUmur): Peringatan {
  const terukur = MENURUT_UMUR[ukuran].flatMap((u) => {
    const nilai = v[u];
    return nilai === null ? [] : [arahJarang(u, nilai, kelompok)];
  });
  if (terukur.length === 0) return KOSONG;
  const arah = terukur.find((a) => a !== null) ?? null;
  return { tingkat: arah ? "kritis" : "netral", arah };
}

const menurutUmur = (ukuran: UkuranTampil): ukuran is keyof typeof MENURUT_UMUR => ukuran in MENURUT_UMUR;

export function peringatanVital(
  ukuran: UkuranTampil, { vitalSigns: v, statusKesadaran }: Pick<Pengukuran, "vitalSigns" | "statusKesadaran">, batas: BatasPeringatan, kelompok: KelompokUmur | null,
): Peringatan {
  if (ukuran === "kesadaran") return nilaiKesadaran(statusKesadaran);
  if (ukuran === "gcs" && totalGcs(v) === null && (v.gcsEye !== null || v.gcsVerbal !== null || v.gcsMotor !== null)) return { tingkat: "netral", arah: null };
  if (kelompok && kelompok !== "dewasa" && menurutUmur(ukuran)) return nilaiBelumDewasa(ukuran, v, kelompok);
  return ukuran === "td"
    ? terberat(nilaiAngka(v.tdSistolik, batas.sistolik), nilaiAngka(v.tdDiastolik, batas.diastolik))
    : nilaiAngka(ukuran === "gcs" ? totalGcs(v) : v[ukuran], batas[ukuran]);
}
