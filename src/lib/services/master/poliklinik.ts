import { findLocation } from "@/lib/dal/ruanganDal";
import { Errors } from "@/lib/errors/appError";

export async function pastikanPoliklinik(locationId: string): Promise<void> {
  const lokasi = await findLocation(locationId);
  if (lokasi?.locationType !== "Rawat_Jalan") throw Errors.validation("Ruangan yang dipilih bukan poliklinik");
}
