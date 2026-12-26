import { angkaHasil, rentangHasil } from "@/lib/lab/angkaHasil";

export type DerajatGinjal = "G1" | "G2" | "G3a" | "G3b" | "G4" | "G5";

export interface Kreatinin {
  mgdl: number | null;
  pada: string;
  tulisan?: string;
}

export interface FungsiGinjal {
  kreatinin: number | null;
  tulisan: string | null;
  pada: string;
  lama: boolean;
  egfr: number | null;
  egfrTubuh: number | null;
  crcl: number | null;
  derajat: DerajatGinjal | null;
  berubah: boolean;
}

export interface PasienGinjal {
  usia: number | null;
  gender: string;
  kg: number | null;
  cm: number | null;
}

const JAM = 3_600_000;
const HARI = 24 * JAM;
const UMOL_PER_MGDL = 88.4;
const HARI_LAMA = 90;
const DERAJAT: readonly [number, DerajatGinjal][] = [[90, "G1"], [60, "G2"], [45, "G3a"], [30, "G3b"], [15, "G4"], [0, "G5"]];

export const LABEL_DERAJAT: Record<DerajatGinjal, string> = {
  G1: "normal",
  G2: "menurun ringan",
  G3a: "menurun ringan sampai sedang",
  G3b: "menurun sedang sampai berat",
  G4: "menurun berat",
  G5: "gagal ginjal",
};

function angkaTerburuk(nilai: string | null): number | null {
  const rentang = rentangHasil(nilai ?? undefined);
  const angka = rentang && (rentang.batas === "lebih" ? rentang.min : rentang.max);
  return angka && angka > 0 && Number.isFinite(angka) ? angka : null;
}

export function kreatininMgdl(nilai: string | null, satuan: string | null): number | null {
  const angka = angkaTerburuk(nilai);
  if (angka === null) return null;
  const rapi = (satuan ?? "").toLowerCase().replace(/\s/g, "");
  if (rapi === "mg/dl") return angka;
  return /^(µ|μ|u|mc)mol\/l$/.test(rapi) ? angka / UMOL_PER_MGDL : null;
}

export function bacaKreatinin(nilai: string | null, satuan: string | null, pada: string): Kreatinin {
  const mgdl = kreatininMgdl(nilai, satuan);
  const pasti = mgdl !== null && angkaHasil(nilai) !== null;
  return { mgdl, pada, ...(!pasti && { tulisan: [nilai?.trim(), satuan?.trim()].filter(Boolean).join(" ") }) };
}

export function hitungEgfr(kreatinin: number | null, usia: number | null, gender: string): number | null {
  if (!kreatinin || kreatinin <= 0 || usia === null || usia < 18 || !["L", "P"].includes(gender)) return null;
  const perempuan = gender === "P";
  const rasio = kreatinin / (perempuan ? 0.7 : 0.9);
  return Math.round(
    142 * Math.min(rasio, 1) ** (perempuan ? -0.241 : -0.302) * Math.max(rasio, 1) ** -1.2 * 0.9938 ** usia * (perempuan ? 1.012 : 1),
  );
}

export const luasTubuh = (kg: number, cm: number): number => Math.sqrt((kg * cm) / 3600);

export function hitungCrcl(kreatinin: number | null, { usia, gender, kg }: PasienGinjal): number | null {
  if (!kreatinin || usia === null || usia < 18 || !kg || !["L", "P"].includes(gender)) return null;
  return Math.round(((140 - usia) * kg) / (72 * kreatinin) * (gender === "P" ? 0.85 : 1));
}

function sedangBerubah([terakhir, ...sebelumnya]: readonly Kreatinin[]): boolean {
  const { mgdl: kini } = terakhir;
  return kini !== null && sebelumnya.some(({ mgdl, pada }) => {
    if (mgdl === null) return false;
    const jarak = Date.parse(terakhir.pada) - Date.parse(pada);
    const [rendah, tinggi] = [Math.min(mgdl, kini), Math.max(mgdl, kini)];
    return (jarak <= 48 * JAM && tinggi - rendah >= 0.3 - 1e-9) || (jarak <= 7 * HARI && tinggi / rendah >= 1.5);
  });
}

export function nilaiFungsiGinjal(riwayat: readonly Kreatinin[], pasien: PasienGinjal, kini: Date): FungsiGinjal | null {
  const terakhir = riwayat[0];
  if (!terakhir) return null;
  const egfr = hitungEgfr(terakhir.mgdl, pasien.usia, pasien.gender);
  return {
    kreatinin: terakhir.mgdl === null ? null : Math.round(terakhir.mgdl * 100) / 100,
    tulisan: terakhir.tulisan ?? null,
    pada: terakhir.pada,
    lama: kini.getTime() - Date.parse(terakhir.pada) > HARI_LAMA * HARI,
    egfr,
    egfrTubuh: egfr !== null && pasien.kg && pasien.cm ? Math.round((egfr * luasTubuh(pasien.kg, pasien.cm)) / 1.73) : null,
    crcl: hitungCrcl(terakhir.mgdl, pasien),
    derajat: egfr === null ? null : (DERAJAT.find(([batas]) => egfr >= batas)?.[1] ?? null),
    berubah: sedangBerubah(riwayat),
  };
}

export const perluSesuaikanDosis = (fungsi: FungsiGinjal | null): boolean =>
  !!fungsi && (fungsi.kreatinin === null || fungsi.berubah || (fungsi.egfr !== null && fungsi.egfr < 60) || (fungsi.crcl !== null && fungsi.crcl < 60));
