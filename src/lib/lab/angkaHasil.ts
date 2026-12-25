const ANGKA = String.raw`\d+(?:[.,]\d+)?`;
const TULISAN_ANGKA = new RegExp(String.raw`^(?:[<>]=?|[≤≥])?\s*-?${ANGKA}(?:\s*[-–]\s*${ANGKA})?$`);
const BUKAN_TITER = String.raw`(?!\s*(?:\+|[-–/:^]\s*\d))`;
const KETERANGAN = String.raw`(?:\s*[^\d\s.,+].*|\s*[.,]\s*(?:\D.*)?)?`;
const RENTANG = new RegExp(String.raw`^([<>]=?|[≤≥])?\s*(-?${ANGKA})(?:\s*[-–]\s*(${ANGKA}))?${BUKAN_TITER}${KETERANGAN}$`);

export interface RentangHasil {
  min: number;
  max: number;
  batas: "lebih" | "kurang" | null;
}

export function normalAngka(nilai: string | undefined): string | undefined {
  const rapi = nilai?.trim();
  return rapi && TULISAN_ANGKA.test(rapi) ? rapi.replaceAll(",", ".") : rapi;
}

export function angkaHasil(nilai: string | null | undefined): number | null {
  const rapi = normalAngka(nilai ?? undefined);
  return rapi && /^-?\d+(\.\d+)?$/.test(rapi) ? Number(rapi) : null;
}

const keAngka = (teks: string) => Number(teks.replace(",", "."));

export function rentangHasil(nilai: string | undefined): RentangHasil | null {
  const rapi = nilai?.trim() ?? "";
  if (/^hi(gh)?$/i.test(rapi)) return { min: Infinity, max: Infinity, batas: "lebih" };
  if (/^low?$/i.test(rapi)) return { min: -Infinity, max: -Infinity, batas: "kurang" };
  const cocok = RENTANG.exec(rapi);
  if (!cocok) return null;
  const [, tanda, awal, akhir] = cocok;
  const min = keAngka(awal);
  if (tanda && akhir) return null;
  if (tanda) {
    return /[>≥]/.test(tanda)
      ? { min, max: Infinity, batas: "lebih" }
      : { min: Math.min(0, min), max: min, batas: "kurang" };
  }
  const max = akhir ? keAngka(akhir) : min;
  return max < min ? null : { min, max, batas: null };
}
