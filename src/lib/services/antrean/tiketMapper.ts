import { namaTersamar } from "@/lib/antrean/apm/isian";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { TiketDTO, TujuanPasien } from "@/lib/schemas/antrean/anjungan";
import {
  STATUS_AKHIR,
  STATUS_DI_LOKET,
  type CaraBayar,
  type JenisPasien,
  type StatusAntrean,
} from "@/lib/schemas/antrean/nilai";
import { namaTampilPegawai } from "@/lib/services/actorName";

const DI_POLI: readonly StatusAntrean[] = ["MenungguPoli", "DipanggilPoli", "DilayaniPoli"];

function tujuanPasien(a: AntreanEntity, status: StatusAntrean): TujuanPasien | null {
  if (status === "Booked" || STATUS_AKHIR.includes(status)) return null;
  if (STATUS_DI_LOKET.includes(status)) return { jenis: "Loket", nama: a.loket?.nama ?? "Loket admisi" };
  if (DI_POLI.includes(status)) return { jenis: "Poli", nama: a.poli?.location.nama ?? "Poliklinik" };
  return { jenis: "Farmasi", nama: "Farmasi" };
}

export function toTiketDTO(a: AntreanEntity): TiketDTO {
  const status = a.status as StatusAntrean;
  return {
    kodebooking: a.kodebooking,
    nomor: formatNomor(a.awalan, a.angka),
    jenisPasien: a.jenisPasien as JenisPasien,
    caraBayar: a.caraBayar as CaraBayar,
    status,
    nama: a.pasien ? namaTersamar(a.pasien.nama) : null,
    poli: a.poli?.location.nama ?? null,
    dokter: a.dokter ? namaTampilPegawai(a.dokter.pegawai) : null,
    estimasiAt: a.estimasiAt?.toISOString() ?? null,
    tujuan: tujuanPasien(a, status),
  };
}
