import { nomorDiPoli, nomorFarmasi } from "@/lib/antrean/nomorAntrean";
import type { KunjunganEntity, KunjunganListEntity } from "@/lib/dal/kunjunganDal";
import type { KunjunganDTO, KunjunganListItemDTO } from "@/lib/schemas/kunjungan";
import { STATUS_DI_FARMASI, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { toRujukanDTO, toSepDTO } from "@/lib/services/bpjsService";

function antreanFarmasi({ antrean }: NonNullable<KunjunganEntity>): KunjunganDTO["antreanFarmasi"] {
  if (!antrean || !STATUS_DI_FARMASI.includes(antrean.status as StatusAntrean)) return null;
  return { nomor: nomorFarmasi(antrean) };
}

const statusAntrean = ({ antrean }: { antrean: { status: string } | null }): StatusAntrean | null =>
  (antrean?.status ?? null) as StatusAntrean | null;

export function toKunjunganDTO(k: NonNullable<KunjunganEntity>, menungguAdmisi = false): KunjunganDTO {
  return {
    id: k.id,
    noKunjungan: k.noKunjungan,
    noPendaftaran: k.noPendaftaran,
    unit: k.unit,
    areaRawat: k.areaRawat,
    status: k.status,
    waktuKunjungan: k.waktuKunjungan.toISOString(),
    poli: k.poli,
    dpjpId: k.dpjpId,
    ruanganId: k.ruanganId,
    kelas: k.kelas,
    kelasHak: k.kelasHak,
    titipan: k.titipan,
    titipanAlasan: k.titipanAlasan,
    triaseLevel: k.triaseLevel,
    caraMasuk: k.caraMasuk,
    caraDatang: k.caraDatang,
    asalMasuk: k.asalMasuk,
    callState: k.callState,
    recallCount: k.recallCount,
    nomorAntrean: k.antrean ? nomorDiPoli(k.antrean) : null,
    statusAntrean: statusAntrean(k),
    kodebooking: k.antrean?.kodebooking ?? null,
    antreanFarmasi: antreanFarmasi(k),
    keluhan: k.keluhan,
    diagnosaMasuk: k.diagnosaMasuk,
    kodeIcdMasuk: k.kodeIcdMasuk,
    penjaminTipe: k.penjaminTipe,
    penjaminId: k.penjaminId,
    paketLayananId: k.paketLayananId ?? null,
    pasien: {
      id: k.pasien.id,
      noRm: k.pasien.noRm,
      nama: k.pasien.nama,
      gender: k.pasien.gender,
      tanggalLahir: k.pasien.tanggalLahir ? k.pasien.tanggalLahir.toISOString().slice(0, 10) : null,
    },
    rujukan: k.rujukan ? toRujukanDTO(k.rujukan) : null,
    sep: k.sep ? toSepDTO(k.sep) : null,
    sepError: null,
    lockedAt: k.lockedAt ? k.lockedAt.toISOString() : null,
    menungguAdmisi,
    selesaiAt: k.selesaiAt ? k.selesaiAt.toISOString() : null,
    selesaiPertamaAt: k.selesaiPertamaAt ? k.selesaiPertamaAt.toISOString() : null,
    disposisi: k.disposisi,
    alasanReopen: k.alasanReopen,
    dilayaniAt: k.dilayaniAt ? k.dilayaniAt.toISOString() : null,
    version: k.version,
    createdAt: k.createdAt.toISOString(),
  };
}

export function toKunjunganListDTO(
  k: KunjunganListEntity,
  { dpjpNama, ruanganNama }: Pick<KunjunganListItemDTO, "dpjpNama" | "ruanganNama">,
): KunjunganListItemDTO {
  return {
    id: k.id,
    noKunjungan: k.noKunjungan,
    unit: k.unit,
    areaRawat: k.areaRawat,
    status: k.status,
    waktuKunjungan: k.waktuKunjungan.toISOString(),
    poli: k.poli,
    dpjpId: k.dpjpId,
    dpjpNama,
    ruanganId: k.ruanganId,
    ruanganNama,
    kelas: k.kelas,
    kelasHak: k.kelasHak,
    titipan: k.titipan,
    triaseLevel: k.triaseLevel,
    callState: k.callState,
    recallCount: k.recallCount,
    nomorAntrean: k.antrean ? nomorDiPoli(k.antrean) : null,
    statusAntrean: statusAntrean(k),
    penjaminTipe: k.penjaminTipe,
    penjaminId: k.penjaminId,
    keluhan: k.keluhan,
    diagnosaMasuk: k.diagnosaMasuk,
    kodeIcdMasuk: k.kodeIcdMasuk,
    pasien: {
      id: k.pasien.id,
      noRm: k.pasien.noRm,
      nama: k.pasien.nama,
      gender: k.pasien.gender,
      tanggalLahir: k.pasien.tanggalLahir ? k.pasien.tanggalLahir.toISOString().slice(0, 10) : null,
    },
    sep: k.sep ? { id: k.sep.id, noSep: k.sep.noSep, status: k.sep.status } : null,
    selesaiAt: k.selesaiAt ? k.selesaiAt.toISOString() : null,
    version: k.version,
    createdAt: k.createdAt.toISOString(),
  };
}
