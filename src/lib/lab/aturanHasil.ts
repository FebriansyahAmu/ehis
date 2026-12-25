import type { LabParameterDTO, LabTestDTO } from "@/lib/schemas/master/labTest";
import { rentangHasil } from "./angkaHasil";
import { pilihRujukan, TANPA_RUJUKAN_UMUR, type PasienRujukan } from "./rujukanUmur";

export type FlagHasil = "N" | "H" | "L" | "C";

export interface BatasNilai {
  nilaiMin?: number;
  nilaiMax?: number;
  criticalLow?: number;
  criticalHigh?: number;
}

export interface BarisHasil<K extends string = string> extends BatasNilai {
  rowKey: string;
  labTestId?: string;
  labParameterId?: string;
  kode: string;
  nama: string;
  kategori: K;
  satuan: string;
  rujukanStr: string;
}

export interface ItemPeriksa<K extends string = string> {
  id: string;
  labTestId?: string | null;
  kode: string;
  nama: string;
  kategori: K;
}

export interface NilaiKritis {
  rowKey: string;
  testNama: string;
  nilai: string;
  threshold: string;
}

function batasParameter(p: LabParameterDTO, pasien: PasienRujukan): BatasNilai & { rujukanStr: string } {
  const terpilih = pilihRujukan(p.rujukan, pasien);
  const kritisUmum = { criticalLow: p.criticalLow ?? undefined, criticalHigh: p.criticalHigh ?? undefined };
  if (!terpilih) {
    return { ...kritisUmum, rujukanStr: p.rujukan.length > 0 ? TANPA_RUJUKAN_UMUR : p.nilaiNormalText || "—" };
  }
  const { rujukan: { low, high, criticalLow, criticalHigh }, dewasa } = terpilih;
  return {
    nilaiMin: low,
    nilaiMax: high,
    criticalLow: criticalLow ?? kritisUmum.criticalLow,
    criticalHigh: criticalHigh ?? kritisUmum.criticalHigh,
    rujukanStr: `${low} – ${high}${dewasa ? " (dewasa)" : ""}`,
  };
}

export function susunBaris<K extends string>(
  items: readonly ItemPeriksa<K>[], tests: readonly LabTestDTO[], pasien: PasienRujukan,
): BarisHasil<K>[] {
  const katalog = new Map(tests.map((t) => [t.id, t]));
  return items.flatMap((item): BarisHasil<K>[] => {
    const tes = item.labTestId ? katalog.get(item.labTestId) : undefined;
    if (!tes?.parameters.length) {
      return [{ rowKey: item.id, kode: item.kode, nama: item.nama, kategori: item.kategori, satuan: "", rujukanStr: "—" }];
    }
    return tes.parameters.map((p) => ({
      rowKey: `${tes.id}:${p.id}`,
      labTestId: tes.id,
      labParameterId: p.id,
      kode: tes.kode || item.kode,
      nama: p.nama,
      kategori: item.kategori,
      satuan: p.satuan ?? "",
      ...batasParameter(p, pasien),
    }));
  });
}

export function flagHasil(
  nilai: string | undefined,
  { nilaiMin = -Infinity, nilaiMax = Infinity, criticalLow = -Infinity, criticalHigh = Infinity }: BatasNilai,
): FlagHasil | undefined {
  const hasil = rentangHasil(nilai);
  if (!hasil) return undefined;
  if (hasil.min < criticalLow || hasil.max > criticalHigh) return "C";
  if (nilaiMin === -Infinity && nilaiMax === Infinity) return undefined;
  if (hasil.batas === "lebih" && hasil.min >= nilaiMax) return "H";
  if (hasil.batas === "kurang" && hasil.max <= nilaiMin) return "L";
  if (hasil.min >= nilaiMin && hasil.max <= nilaiMax) return "N";
  if (hasil.batas) return undefined;
  return hasil.min < nilaiMin ? "L" : "H";
}

function batasTerlewati({ nilai, satuan, criticalLow, criticalHigh }: BarisHasil & { nilai?: string }): string {
  const hasil = rentangHasil(nilai);
  if (hasil && criticalHigh !== undefined && hasil.max > criticalHigh) return `> ${criticalHigh} ${satuan}`.trim();
  if (hasil && criticalLow !== undefined && hasil.min < criticalLow) return `< ${criticalLow} ${satuan}`.trim();
  return "—";
}

export const nilaiKritis = (hasil: readonly (BarisHasil & { nilai?: string })[]): NilaiKritis[] =>
  hasil
    .filter((h) => flagHasil(h.nilai, h) === "C")
    .map((h) => ({
      rowKey: h.rowKey,
      testNama: h.nama,
      nilai: `${h.nilai?.trim()} ${h.satuan}`.trim(),
      threshold: batasTerlewati(h),
    }));
