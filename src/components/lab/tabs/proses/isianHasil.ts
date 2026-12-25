import type { SaveLabResultBody } from "@/lib/api/lab/labResult";
import { isiMedan, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { hasilKey, type CriticalNotif, type HasilItem, type LabOrder } from "../../labShared";
import { normalAngka } from "@/lib/lab/angkaHasil";
import { ambangKritis, flagDari, terisi } from "./prosesShared";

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
  baris.map((h) => ({ ...h, nilai: nilai[hasilKey(h)] }));

export const nilaiKritis = (hasil: readonly HasilItem[]): CriticalNotif[] =>
  hasil
    .filter((h) => terisi(h) && flagDari(h) === "C")
    .map((h) => ({
      testNama: h.nama,
      nilai: `${h.nilai?.trim()} ${h.satuan}`.trim(),
      threshold: ambangKritis(h),
      confirmed: false,
    }));

export const susunNilai = (hasil: readonly HasilItem[]): SaveLabResultBody["values"] =>
  hasil.map((h) => ({
    rowKey: hasilKey(h),
    labTestId: h.labTestId,
    labParameterId: h.labParameterId,
    kodeTes: h.kode,
    nama: h.nama,
    kategori: h.kategori,
    nilai: normalAngka(h.nilai) || undefined,
    satuan: h.satuan,
    rujukanStr: h.rujukanStr,
    nilaiMin: h.nilaiMin,
    nilaiMax: h.nilaiMax,
    criticalLow: h.criticalLow,
    criticalHigh: h.criticalHigh,
    flag: flagDari(h),
  }));
