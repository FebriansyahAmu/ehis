import { namaTersamar } from "@/lib/antrean/apm/isian";
import { kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku } from "@/lib/antrean/nomorAntrean";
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
  if (STATUS_DI_LOKET.includes(status)) {
    return { jenis: "Loket", nama: a.loket?.nama ?? "Loket admisi", pos: a.loket?.pos.nama ?? null };
  }
  if (DI_POLI.includes(status)) return { jenis: "Poli", nama: a.poli?.location.nama ?? "Poliklinik", pos: null };
  return a.farmasiAngka === null
    ? { jenis: "AnjunganFarmasi", nama: "Anjungan farmasi", pos: null }
    : { jenis: "Farmasi", nama: "Farmasi", pos: null };
}

export function toTiketDTO(a: AntreanEntity, diDepan: number | null): TiketDTO {
  const status = a.status as StatusAntrean;
  return {
    kodebooking: a.kodebooking,
    nomor: nomorBerlaku(a),
    tanggal: kunciTanggal(a.tanggal),
    jenisPasien: a.jenisPasien as JenisPasien,
    caraBayar: a.caraBayar as CaraBayar,
    status,
    nama: a.pasien ? namaTersamar(a.pasien.nama) : null,
    poli: a.poli?.location.nama ?? null,
    dokter: a.dokter ? namaTampilPegawai(a.dokter.pegawai) : null,
    jamPraktik: a.slot ? { mulai: a.slot.jamMulai, selesai: a.slot.jamSelesai } : null,
    estimasiAt: a.estimasiAt?.toISOString() ?? null,
    tujuan: tujuanPasien(a, status),
    diDepan,
  };
}
