import type { SaveLabResultBody } from "@/lib/api/lab/labResult";
import { isiMedan, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { HasilItem, LabOrder } from "../../labShared";

export interface IsianHasil {
  nilai: Partial<Record<string, string>>;
  catatan: string;
}

export const DRAF_HASIL = jenisDraf<IsianBerdasar<IsianHasil>>("hasil-lab", "Hasil pemeriksaan");

export const HASIL_KOSONG: IsianHasil = { nilai: {}, catatan: "" };

const BISA_DIISI: readonly LabOrder["status"][] = ["Diterima", "Sampel Diterima", "Dianalisa"];

export const bisaDiisi = ({ status }: Pick<LabOrder, "status">): boolean => BISA_DIISI.includes(status);

export const ubahNilai = (isian: IsianHasil, kunci: string, nilai: string): IsianHasil => ({
  ...isian,
  nilai: isiMedan(isian.nilai, kunci, nilai),
});

export const pasangNilai = (baris: readonly HasilItem[], { nilai }: IsianHasil): HasilItem[] =>
  baris.map((h) => ({ ...h, nilai: nilai[h.rowKey] }));

export const susunNilai = (hasil: readonly HasilItem[]): SaveLabResultBody["values"] =>
  hasil.map(({ rowKey, nilai }) => ({ rowKey, nilai: nilai?.trim() || undefined }));
