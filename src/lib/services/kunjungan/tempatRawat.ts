import * as ruanganDal from "@/lib/dal/ruanganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { areaRawat, type AreaRawat } from "@/lib/kunjungan/areaRawat";
import { kelasRuangan, ruangInap, type KelasRawat } from "@/lib/ruangan/jenisRuangan";
import type { RegisterKunjunganInput } from "@/lib/schemas/kunjungan";

type Isian = Pick<RegisterKunjunganInput, "unit" | "ruanganId" | "bedId" | "kelas">;

export interface TempatRawat {
  areaRawat: AreaRawat;
  kelas?: KelasRawat;
}

export async function tempatRawat({ unit, ruanganId, bedId, kelas }: Isian, tx?: Tx): Promise<TempatRawat> {
  const ruangan = ruanganId ? await ruanganDal.findLocation(ruanganId, tx) : null;
  const area = areaRawat(unit, ruangan?.locationType);
  if (unit !== "RawatInap") return { areaRawat: area };
  if (!ruanganId) {
    if (bedId) throw Errors.validation("Pilih ruangan tempat bed ini berada");
    return { areaRawat: area, kelas };
  }
  if (!ruangan?.active) throw Errors.validation("Ruangan tidak ditemukan atau sudah tidak aktif. Pilih ruangan lain.");
  if (!ruangInap(ruangan.locationType)) throw Errors.validation(`${ruangan.nama} bukan ruang rawat inap. Pilih ruangan lain.`);
  if (bedId && !ruangan.beds.some((bed) => bed.id === bedId)) throw Errors.validation(`Bed yang dipilih bukan bagian dari ${ruangan.nama}`);
  return { areaRawat: area, kelas: kelasRuangan(ruangan) ?? undefined };
}
