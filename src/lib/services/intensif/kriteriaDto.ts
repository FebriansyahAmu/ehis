import type { BarisKriteria } from "@/lib/dal/intensif/kriteriaIntensifDal";
import type { Kriteria } from "@/lib/intensif/kriteria/kriteria";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { KriteriaIntensifDTO, PengesahanDTO, StatusKriteria } from "@/lib/schemas/master/kriteriaIntensif";

type Pengesahan = Pick<BarisKriteria, "versi" | "nomorSk" | "tanggalSk" | "penyusun" | "berlakuAt" | "berlakuOleh" | "digantikanAt">;

export function kePengesahan({ versi, nomorSk, tanggalSk, penyusun, berlakuAt, berlakuOleh, digantikanAt }: Pengesahan): PengesahanDTO | null {
  if (versi === null || !nomorSk || !tanggalSk || !penyusun || !berlakuAt || !berlakuOleh) return null;
  return {
    versi,
    nomorSk,
    tanggalSk: tanggalSk.toISOString().slice(0, 10),
    penyusun,
    berlakuAt: berlakuAt.toISOString(),
    berlakuOleh,
    digantikanAt: digantikanAt?.toISOString() ?? null,
  };
}

export const keKriteriaDTO = (baris: BarisKriteria): KriteriaIntensifDTO => ({
  id: baris.id,
  jenis: baris.jenisRuangan as JenisIntensif,
  status: baris.status as StatusKriteria,
  masuk: baris.masuk as unknown as Kriteria[],
  keluar: baris.keluar as unknown as Kriteria[],
  pengesahan: kePengesahan(baris),
  diubahOleh: baris.diubahOleh,
  diubahAt: baris.updatedAt.toISOString(),
  version: baris.version,
});
