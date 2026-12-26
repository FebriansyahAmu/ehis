import type { BarisHasil } from "@/lib/lab/aturanHasil";
import type { LaporanKritisInput } from "@/lib/schemas/lab/labResult";
import type { PoctBody, PoctDTO } from "@/lib/schemas/lab/poct";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";

export interface IsianPoct {
  tes: string | null;
  nilai: Readonly<Record<string, string>>;
  waktu: string;
  alat: string;
  catatan: string;
}

export type MedanPoct = "tes" | "hasil" | "waktu" | "alat";

export const isianBaru = (alat = ""): IsianPoct => ({
  tes: null,
  nilai: {},
  waktu: toLocalInputValue(new Date().toISOString()),
  alat,
  catatan: "",
});

export const pasangNilai = <K extends string>(baris: readonly BarisHasil<K>[], nilai: IsianPoct["nilai"]) =>
  baris.map((b) => ({ ...b, nilai: nilai[b.rowKey] ?? "" }));

export function periksaPoct({ tes, nilai, waktu, alat }: IsianPoct): Record<MedanPoct, string | null> {
  return {
    tes: tes ? null : "Pilih pemeriksaan",
    hasil: Object.values(nilai).some((v) => v.trim()) ? null : "Isi hasilnya",
    waktu: waktu ? null : "Isi waktu pemeriksaan",
    alat: alat.trim() ? null : "Isi alat yang dipakai",
  };
}

export const medanSalah = (galat: Record<MedanPoct, string | null>): MedanPoct | undefined =>
  (["tes", "hasil", "waktu", "alat"] as const).find((m) => galat[m]);

export const bodyPoct = (isian: IsianPoct & { tes: string }, baris: readonly BarisHasil[], laporanKritis: LaporanKritisInput[]): PoctBody => ({
  labTestId: isian.tes,
  waktu: localInputToIso(isian.waktu) ?? isian.waktu,
  alat: isian.alat,
  catatan: isian.catatan,
  laporanKritis,
  values: baris.map(({ rowKey }) => ({ rowKey, nilai: isian.nilai[rowKey] })),
});

export const alatTerakhir = (hasil: readonly PoctDTO[], tes: string | null): string =>
  (hasil.find((h) => h.labTestId === tes) ?? hasil[0])?.alat ?? "";

export const gabungHasil = (lama: readonly PoctDTO[], baru: PoctDTO): PoctDTO[] =>
  [baru, ...lama.filter((h) => h.id !== baru.id)].sort((a, b) => b.waktu.localeCompare(a.waktu));
