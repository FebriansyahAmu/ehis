import { listActiveBedAllocations } from "@/lib/api/bedAllocation";
import { getDokter } from "@/lib/api/dokter";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatient } from "@/lib/api/patients";
import { getTree } from "@/lib/api/ruangan";
import type { RawatInapPatientDetail } from "@/lib/data";
import { kelasRawat } from "@/lib/ruangan/jenisRuangan";
import { dtoToRawatInapPatientDetail, type RIDetailOpts } from "./riDetailApi";
import { riKelasOf, riRoomsFromTree } from "./riLandingShared";

async function ambilPenempatan(
  { id, ruanganId, kelas }: KunjunganDTO,
  signal: AbortSignal,
): Promise<Pick<RIDetailOpts, "ruanganNama" | "noBed" | "kelas">> {
  const [ruangan, alokasi] = await Promise.all([
    getTree(signal).then(riRoomsFromTree).catch(() => []),
    listActiveBedAllocations(undefined, signal).catch(() => []),
  ]);
  const milik = alokasi.filter((a) => a.kunjunganId === id);
  const ditempati = milik.find((a) => a.status === "Occupied") ?? milik[0];
  const kamar = ruangan.find((r) => r.id === ruanganId);
  return {
    ruanganNama: kamar?.name,
    noBed: ruangan.flatMap((r) => r.beds).find((b) => b.id === ditempati?.bedId)?.kode,
    kelas: kamar ? riKelasOf(kamar) : (kelasRawat(kelas) ? kelas : undefined),
  };
}

export async function susunPasienRi(kunjungan: KunjunganDTO, signal: AbortSignal): Promise<RawatInapPatientDetail> {
  const [pasien, dpjp, penempatan] = await Promise.all([
    getPatient(kunjungan.pasien.id, signal),
    kunjungan.dpjpId ? getDokter(kunjungan.dpjpId, signal).catch(() => null) : null,
    ambilPenempatan(kunjungan, signal),
  ]);
  return dtoToRawatInapPatientDetail(kunjungan, pasien, {
    ...penempatan,
    dpjpNama: dpjp?.namaTampil,
    spesialis: dpjp?.spesialisLabel,
  });
}
