import type { LabRujukanDTO, LabTestDTO } from "@/lib/schemas/master/labTest";
import { normalAngka } from "./angkaHasil";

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

export interface PasienRujukan {
  gender: "L" | "P";
  usia: number | null;
}

export interface NilaiKritis {
  rowKey: string;
  testNama: string;
  nilai: string;
  threshold: string;
}

function pilihRujukan(rujukan: readonly LabRujukanDTO[], { gender, usia }: PasienRujukan): LabRujukanDTO | undefined {
  const seumur = ({ usiaMin, usiaMax }: LabRujukanDTO) =>
    usia === null
      ? usiaMin === undefined && usiaMax === undefined
      : usia >= (usiaMin ?? 0) && usia <= (usiaMax ?? Infinity);
  return (
    rujukan.find((r) => r.gender === gender && seumur(r)) ??
    rujukan.find((r) => r.gender === "LP" && seumur(r)) ??
    rujukan.find((r) => r.gender === gender) ??
    rujukan.find((r) => r.gender === "LP") ??
    rujukan[0]
  );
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
    return tes.parameters.map((p) => {
      const rujukan = pilihRujukan(p.rujukan, pasien);
      return {
        rowKey: `${tes.id}:${p.id}`,
        labTestId: tes.id,
        labParameterId: p.id,
        kode: tes.kode || item.kode,
        nama: p.nama,
        kategori: item.kategori,
        satuan: p.satuan ?? "",
        rujukanStr: rujukan ? `${rujukan.low} – ${rujukan.high}` : p.nilaiNormalText || "—",
        nilaiMin: rujukan?.low,
        nilaiMax: rujukan?.high,
        criticalLow: p.criticalLow ?? undefined,
        criticalHigh: p.criticalHigh ?? undefined,
      };
    });
  });
}

const bacaNilai = (nilai: string | undefined): number => parseFloat(normalAngka(nilai) ?? "");

export function flagHasil(
  nilai: string | undefined, { nilaiMin, nilaiMax, criticalLow, criticalHigh }: BatasNilai,
): FlagHasil | undefined {
  const v = bacaNilai(nilai);
  if (Number.isNaN(v)) return undefined;
  if (criticalLow !== undefined && v < criticalLow) return "C";
  if (criticalHigh !== undefined && v > criticalHigh) return "C";
  if (nilaiMin !== undefined && v < nilaiMin) return "L";
  if (nilaiMax !== undefined && v > nilaiMax) return "H";
  return "N";
}

function batasTerlewati({ nilai, satuan, criticalLow, criticalHigh }: BarisHasil & { nilai?: string }): string {
  const v = bacaNilai(nilai);
  if (criticalHigh !== undefined && v > criticalHigh) return `> ${criticalHigh} ${satuan}`.trim();
  if (criticalLow !== undefined && v < criticalLow) return `< ${criticalLow} ${satuan}`.trim();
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
