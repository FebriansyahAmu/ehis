import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { saranParameter } from "@/lib/farmasi/klinis/saranParameter";
import { angkaHasil } from "@/lib/lab/angkaHasil";

export interface BarisParameter {
  nama: string;
  satuan: string;
  bawah: string;
  atas: string;
  frekuensi: string;
}

export interface IsianPemantauan {
  obat: string | null;
  tujuan: string;
  parameter: BarisParameter[];
}

export const PARAMETER_KOSONG: BarisParameter = { nama: "", satuan: "", bawah: "", atas: "", frekuensi: "" };

export const PEMANTAUAN_KOSONG: IsianPemantauan = { obat: null, tujuan: "", parameter: [PARAMETER_KOSONG] };

export const DRAF_PEMANTAUAN = jenisDraf<IsianBerdasar<IsianPemantauan>>("farmasi-pemantauan", "Pemantauan terapi");

const disusunSaran = (parameter: readonly BarisParameter[]): boolean =>
  parameter.every(({ bawah, atas, frekuensi }) => !bawah && !atas && !frekuensi);

export function pilihObat(isian: IsianPemantauan, { resepItemId, nama }: { resepItemId: string; nama: string }): IsianPemantauan {
  if (!disusunSaran(isian.parameter)) return { ...isian, obat: resepItemId };
  const saran = saranParameter(nama).map((p) => ({ ...PARAMETER_KOSONG, ...p }));
  return { ...isian, obat: resepItemId, parameter: saran.length > 0 ? saran : [PARAMETER_KOSONG] };
}

export const ubahBaris = (parameter: readonly BarisParameter[], urut: number, perubahan: Partial<BarisParameter>): BarisParameter[] =>
  parameter.map((p, i) => (i === urut ? { ...p, ...perubahan } : p));

const batas = (teks: string): number | null | string => (teks.trim() ? angkaHasil(teks) ?? teks : null);

export const susunPemantauan = ({ obat, tujuan, parameter }: IsianPemantauan) => ({
  jenis: "Pemantauan",
  obat: obat ? [{ resepItemId: obat }] : [],
  tujuan,
  parameter: parameter.map((p) => ({ ...p, bawah: batas(p.bawah), atas: batas(p.atas) })),
});
