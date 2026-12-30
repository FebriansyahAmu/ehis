import { getDokter } from "@/lib/api/dokter";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatient } from "@/lib/api/patients";
import type { IGDPatientDetail } from "@/lib/data";
import { dtoToIGDPatientDetail } from "./igdDetailApi";

export async function susunPasienIgd(kunjungan: KunjunganDTO, signal: AbortSignal): Promise<IGDPatientDetail> {
  const [pasien, dpjp] = await Promise.all([
    getPatient(kunjungan.pasien.id, signal),
    kunjungan.dpjpId ? getDokter(kunjungan.dpjpId, signal).catch(() => null) : null,
  ]);
  return dtoToIGDPatientDetail(kunjungan, pasien, { dpjpNama: dpjp?.namaTampil });
}
