import type { CreateLabValueData } from "@/lib/dal/lab/labResultDal";
import { Errors } from "@/lib/errors/appError";
import { normalAngka } from "@/lib/lab/angkaHasil";
import { flagHasil, nilaiKritis, type BarisHasil, type NilaiKritis } from "@/lib/lab/aturanHasil";
import type { CriticalNotifDTO, LaporanKritisInput, SaveLabResultInput } from "@/lib/schemas/lab/labResult";

export interface HasilTersusun {
  values: CreateLabValueData[];
  criticalNotifs: CriticalNotifDTO[];
}

function pasangNilai(baris: readonly BarisHasil[], values: SaveLabResultInput["values"]) {
  const nilai = new Map(values.map((v) => [v.rowKey, normalAngka(v.nilai)]));
  const dikenal = new Set(baris.map((b) => b.rowKey));
  if (nilai.size !== dikenal.size || baris.some((b) => !nilai.has(b.rowKey))) {
    throw Errors.conflict("Parameter di Katalog Lab berubah sejak halaman ini dibuka. Periksa lagi isiannya, lalu simpan.");
  }
  const hasil = baris.map((b) => ({ ...b, nilai: nilai.get(b.rowKey) }));
  if (!hasil.some((h) => h.nilai)) throw Errors.validation("Isi minimal satu hasil sebelum menyimpan");
  return hasil;
}

function pasangLaporan(kritis: readonly NilaiKritis[], semua: readonly LaporanKritisInput[], waktu: string): CriticalNotifDTO[] {
  const dilaporkan = new Map(semua.map((l) => [l.rowKey, l]));
  const belum = kritis.filter((k) => !dilaporkan.has(k.rowKey));
  if (belum.length > 0) {
    throw Errors.validation(`Nilai kritis harus dilaporkan dulu: ${belum.map((k) => `${k.testNama} ${k.nilai}`).join(", ")}`);
  }
  return kritis.flatMap(({ rowKey, ...nilai }) => {
    const laporan = dilaporkan.get(rowKey);
    return laporan ? [{ ...nilai, metode: laporan.metode, konfirmasiOleh: laporan.konfirmasiOleh, waktu, confirmed: true }] : [];
  });
}

export function susunHasil(
  baris: readonly BarisHasil[], { values, laporanKritis }: Pick<SaveLabResultInput, "values" | "laporanKritis">, waktu: string,
): HasilTersusun {
  const hasil = pasangNilai(baris, values);
  return {
    values: hasil.map(({ kode, ...h }, urutan) => ({ ...h, kodeTes: kode, flag: flagHasil(h.nilai, h), urutan })),
    criticalNotifs: pasangLaporan(nilaiKritis(hasil), laporanKritis, waktu),
  };
}
