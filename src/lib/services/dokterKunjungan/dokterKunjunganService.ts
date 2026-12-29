import type { Actor } from "@/lib/auth/actor";
import * as dokterDal from "@/lib/dal/dokterKunjungan/dokterKunjunganDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { DokterKunjunganDTO } from "@/lib/schemas/dokterKunjungan/dokterKunjungan";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { spesialistikDokter } from "@/lib/spri/smfPoli";

export interface DokterTerdaftar {
  pegawaiId: string;
  nama: string;
}

export interface DpjpTerdaftar extends DokterTerdaftar {
  spesialistik: string | null;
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

function tolakDokter(sebagai: string, medan: string): never {
  const pesan = `${sebagai} tidak terdaftar sebagai dokter aktif. Pilih lagi dari daftar.`;
  throw Errors.validation(pesan, { fields: { [medan]: pesan } });
}

export async function pastikanDokter(pegawaiId: string, sebagai: string, medan: string): Promise<DokterTerdaftar> {
  const dokter = (await dokterDal.findAktif(pegawaiId)) ?? tolakDokter(sebagai, medan);
  return { pegawaiId: dokter.id, nama: namaTampilPegawai(dokter) };
}

export async function cariDpjp(pegawaiId: string, tx?: Tx): Promise<DpjpTerdaftar | null> {
  const dokter = await dokterDal.findAktif(pegawaiId, tx);
  return dokter && {
    pegawaiId: dokter.id,
    nama: namaTampilPegawai(dokter),
    spesialistik: spesialistikDokter({ spesialistik: dokter.spesialistik, spesialisKode: dokter.dokter?.spesialisKode }),
  };
}

export async function pastikanDpjp(pegawaiId: string, medan: string, tx?: Tx): Promise<DpjpTerdaftar> {
  return (await cariDpjp(pegawaiId, tx)) ?? tolakDokter("DPJP", medan);
}

export async function dokterPenanggung(dpjpId: string | null, { pegawaiId }: Actor): Promise<DokterTerdaftar | null> {
  const dokter = (dpjpId && await dokterDal.findDpjp(dpjpId)) || (pegawaiId && await dokterDal.findAktif(pegawaiId));
  return dokter ? { pegawaiId: dokter.id, nama: namaTampilPegawai(dokter) } : null;
}
