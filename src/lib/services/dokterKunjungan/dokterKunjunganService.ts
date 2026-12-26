import type { Actor } from "@/lib/auth/actor";
import * as dokterDal from "@/lib/dal/dokterKunjungan/dokterKunjunganDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { Errors } from "@/lib/errors/appError";
import type { DokterKunjunganDTO } from "@/lib/schemas/dokterKunjungan/dokterKunjungan";
import { namaTampilPegawai } from "@/lib/services/actorName";

export interface DokterTerdaftar {
  pegawaiId: string;
  nama: string;
}

export async function listDokterKunjungan(kunjunganId: string): Promise<DokterKunjunganDTO[]> {
  const kunjungan = await kunjunganDal.findById(kunjunganId);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  const dokter = await dokterDal.listAktif();
  return dokter.map((d) => ({
    pegawaiId: d.id,
    nama: namaTampilPegawai(d),
    spesialistik: d.spesialistik,
    dpjp: !!d.dokter && d.dokter.id === kunjungan.dpjpId,
    diRuangan: d.penugasanRuangan.some((p) => p.locationId === kunjungan.ruanganId),
  }));
}

export async function pastikanDokter(pegawaiId: string, sebagai: string, medan: string): Promise<DokterTerdaftar> {
  const dokter = await dokterDal.findAktif(pegawaiId);
  if (!dokter) {
    const pesan = `${sebagai} tidak terdaftar sebagai dokter aktif. Pilih lagi dari daftar.`;
    throw Errors.validation(pesan, { fields: { [medan]: pesan } });
  }
  return { pegawaiId: dokter.id, nama: namaTampilPegawai(dokter) };
}

export async function dokterPenanggung(dpjpId: string | null, { pegawaiId }: Actor): Promise<DokterTerdaftar | null> {
  const dokter = (dpjpId && await dokterDal.findDpjp(dpjpId)) || (pegawaiId && await dokterDal.findAktif(pegawaiId));
  return dokter ? { pegawaiId: dokter.id, nama: namaTampilPegawai(dokter) } : null;
}
