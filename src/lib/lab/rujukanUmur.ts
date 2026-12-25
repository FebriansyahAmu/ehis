import type { Umur } from "@/lib/pasien/usia";
import type { LabRujukanDTO } from "@/lib/schemas/master/labTest";

export interface PasienRujukan {
  gender: "L" | "P";
  umur: Umur | null;
}

export interface RujukanTerpilih {
  rujukan: LabRujukanDTO;
  dewasa: boolean;
}

export const TANPA_RUJUKAN_UMUR = "Belum ada untuk umur ini";

const HARI_PER = { hari: 1, bulan: 30, tahun: 365 } as const;
const SEUMUR_HIDUP = 200 * HARI_PER.tahun;
const UMUR_DEWASA: Umur = { tahun: 30, bulan: 360, hari: 10_957 };
const BATAS_ANAK = 18;

export function galatRujukan({ usiaMin = 0, usiaMax = Infinity, low, high, criticalLow = low, criticalHigh = high }: Omit<LabRujukanDTO, "gender">): string | null {
  if (!Number.isInteger(usiaMin) || !(usiaMax === Infinity || Number.isInteger(usiaMax))) return "Umur diisi bilangan bulat";
  if (Number.isNaN(low) || Number.isNaN(high)) return "Isi batas bawah dan batas atas rujukan";
  if (Number.isNaN(criticalLow) || Number.isNaN(criticalHigh)) return "Batas kritis diisi angka";
  if (usiaMin > usiaMax) return "Umur awal melebihi umur akhir";
  if (low > high) return "Batas bawah rujukan melebihi batas atasnya";
  if (criticalLow > low) return "Batas kritis bawah harus sama atau di bawah rujukan";
  return criticalHigh < high ? "Batas kritis atas harus sama atau di atas rujukan" : null;
}

export const adaRujukan = (rujukan: string): boolean => !!rujukan && rujukan !== "—" && rujukan !== TANPA_RUJUKAN_UMUR;

const berumur = ({ usiaMin, usiaMax }: LabRujukanDTO): boolean => usiaMin !== undefined || usiaMax !== undefined;

function memuatUmur({ usiaMin = 0, usiaMax = Infinity, satuanUsia = "tahun" }: LabRujukanDTO, umur: Umur): boolean {
  return umur[satuanUsia] >= usiaMin && umur[satuanUsia] <= usiaMax;
}

function lebarUmur({ usiaMin = 0, usiaMax, satuanUsia = "tahun" }: LabRujukanDTO): number {
  const akhir = usiaMax === undefined ? SEUMUR_HIDUP : (usiaMax + 1) * HARI_PER[satuanUsia];
  return akhir - usiaMin * HARI_PER[satuanUsia];
}

export function pilihRujukan(rujukan: readonly LabRujukanDTO[], { gender, umur }: PasienRujukan): RujukanTerpilih | null {
  const [terpilih] = rujukan
    .filter((r) => (r.gender === gender || r.gender === "LP") && memuatUmur(r, umur ?? UMUR_DEWASA))
    .sort((a, b) => lebarUmur(a) - lebarUmur(b) || Number(a.gender === "LP") - Number(b.gender === "LP"));
  if (!terpilih) return null;
  return { rujukan: terpilih, dewasa: umur === null || (umur.tahun < BATAS_ANAK && !berumur(terpilih)) };
}
