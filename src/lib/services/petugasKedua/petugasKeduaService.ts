import type { Actor } from "@/lib/auth/actor";
import * as petugasDal from "@/lib/dal/petugasKedua/petugasKeduaDal";
import { Errors } from "@/lib/errors/appError";
import { PROFESI_CEK_NARKOTIKA, PROFESI_VERIFIKATOR_OBAT } from "@/lib/petugas/petugasKedua";
import type { PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { namaTampilPegawai } from "@/lib/services/actorName";

interface SyaratPetugas {
  profesi: readonly string[];
  sebutan: string;
  medan: string;
}

export interface PetugasKedua {
  pegawaiId: string;
  nama: string;
}

export const VERIFIKATOR_OBAT: SyaratPetugas = {
  profesi: PROFESI_VERIFIKATOR_OBAT,
  sebutan: "Verifikator kedua",
  medan: "verifikatorId",
};

export const PENDAMPING_NARKOTIKA: SyaratPetugas = {
  profesi: PROFESI_CEK_NARKOTIKA,
  sebutan: "Petugas pendamping",
  medan: "petugas2NarId",
};

const tolak = ({ medan }: SyaratPetugas, pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

export const petugasKeduaWajib = (syarat: SyaratPetugas, keperluan: string) =>
  tolak(syarat, `${syarat.sebutan} wajib dipilih untuk ${keperluan}`);

export async function listPetugasKedua(
  { profesi }: SyaratPetugas, actor: Actor, lokasi: { id?: string | null; kode?: string | null },
): Promise<PetugasPilihanDTO[]> {
  const petugas = await petugasDal.listAktif(profesi);
  return petugas.filter((p) => p.id !== actor.pegawaiId).map((p) => ({
    pegawaiId: p.id,
    nama: namaTampilPegawai(p),
    profesi: p.profesi ?? "",
    diRuangan: p.penugasanRuangan.some(({ location }) => location.id === lokasi.id || location.kode === lokasi.kode),
  }));
}

export async function pastikanPetugasKedua(pegawaiId: string, syarat: SyaratPetugas, actor: Actor): Promise<PetugasKedua> {
  if (pegawaiId === actor.pegawaiId) throw tolak(syarat, `${syarat.sebutan} harus orang yang berbeda`);
  const petugas = await petugasDal.findAktif(pegawaiId, syarat.profesi);
  if (!petugas) throw tolak(syarat, `${syarat.sebutan} tidak ada di daftar petugas aktif. Pilih lagi dari daftar.`);
  return { pegawaiId: petugas.id, nama: namaTampilPegawai(petugas) };
}
