export interface Umur {
  tahun: number;
  bulan: number;
  hari: number;
}

export function hitungUmur(tanggalLahir: string | null | undefined, hariIni: string): Umur | null {
  const lahir = tanggalLahir?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lahir)) return null;
  const [t1, b1, h1] = lahir.split("-").map(Number);
  const [t2, b2, h2] = hariIni.split("-").map(Number);
  const bulan = Math.max(0, (t2 - t1) * 12 + b2 - b1 - Number(h2 < h1));
  const hari = Math.max(0, (Date.parse(hariIni) - Date.parse(lahir)) / 86_400_000);
  return { tahun: Math.floor(bulan / 12), bulan, hari };
}

export function labelUsia(tanggalLahir: string | null | undefined, hariIni: string): string | null {
  const umur = hitungUmur(tanggalLahir, hariIni);
  if (!umur) return null;
  if (umur.tahun >= 5) return `${umur.tahun} th`;
  if (umur.tahun >= 1) return [`${umur.tahun} th`, umur.bulan % 12 > 0 && `${umur.bulan % 12} bln`].filter(Boolean).join(" ");
  return umur.bulan >= 1 ? `${umur.bulan} bln` : `${Math.floor(umur.hari)} hari`;
}

export const usiaTahun = (tanggalLahir: string | null | undefined, hariIni: string): number | null =>
  hitungUmur(tanggalLahir, hariIni)?.tahun ?? null;
