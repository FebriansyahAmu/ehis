import type { Actor } from "@/lib/auth/actor";
import { bacaBukti, terbitkanBukti } from "@/lib/auth/buktiPetugas";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as authDal from "@/lib/dal/authDal";
import * as petugasDal from "@/lib/dal/petugasKedua/petugasKeduaDal";
import { Errors } from "@/lib/errors/appError";
import { PROFESI_CEK_NARKOTIKA, PROFESI_VERIFIKATOR_OBAT, petugasFarmasi } from "@/lib/petugas/petugasKedua";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { periksaSandi, type HasilSandi } from "@/lib/services/auth/periksaSandi";

interface SyaratPetugas {
  profesi: readonly string[];
  sebutan: string;
  farmasiDahulu?: boolean;
}

export interface PetugasKedua {
  pegawaiId: string;
  nama: string;
  profesi: string;
  bukti: string;
}

export const VERIFIKATOR_OBAT: SyaratPetugas = { profesi: PROFESI_VERIFIKATOR_OBAT, sebutan: "Petugas kedua" };

export const PENDAMPING_NARKOTIKA: SyaratPetugas = {
  profesi: PROFESI_CEK_NARKOTIKA,
  sebutan: "Petugas pendamping",
  farmasiDahulu: true,
};

const GALAT_SANDI: Record<Exclude<HasilSandi, "cocok">, string> = {
  salah: "Kata sandinya tidak cocok",
  terkunci: "Akun petugas ini terkunci sementara karena kata sandinya salah berkali-kali. Coba lagi 15 menit lagi",
  nonaktif: "Akun petugas ini tidak aktif",
};

const tolak = (medan: string, pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

export const petugasKeduaWajib = ({ sebutan }: SyaratPetugas, keperluan: string) =>
  tolak("petugasKedua", `${sebutan} wajib mengonfirmasi ${keperluan}`);

interface Lokasi {
  id?: string | null;
  kode?: string | null;
}

export async function listPetugas(profesi: readonly string[], { id, kode }: Lokasi): Promise<PetugasPilihanDTO[]> {
  return (await petugasDal.listAktif(profesi)).map((p) => ({
    pegawaiId: p.id,
    nama: namaTampilPegawai(p),
    profesi: p.profesi ?? "",
    diRuangan: p.penugasanRuangan.some(({ location }) => location.id === id || location.kode === kode),
  }));
}

export async function listPetugasKedua(
  { profesi, farmasiDahulu }: SyaratPetugas, actor: Actor, lokasi: Lokasi,
): Promise<PetugasPilihanDTO[]> {
  const petugas = (await listPetugas(profesi, lokasi)).filter((p) => p.pegawaiId !== actor.pegawaiId);
  return farmasiDahulu ? petugas.sort((a, b) => Number(petugasFarmasi(b.profesi)) - Number(petugasFarmasi(a.profesi))) : petugas;
}

export function makePetugasKeduaService({ clock = systemClock }: { clock?: Clock } = {}) {
  async function petugasSah(pegawaiId: string, { profesi, sebutan }: SyaratPetugas, actor: Actor) {
    if (pegawaiId === actor.pegawaiId) throw tolak("pegawaiId", `${sebutan} harus orang yang berbeda`);
    const petugas = await petugasDal.findAktif(pegawaiId, profesi);
    if (!petugas) throw tolak("pegawaiId", `${sebutan} tidak ada di daftar petugas aktif. Pilih lagi dari daftar.`);
    return { pegawaiId: petugas.id, nama: namaTampilPegawai(petugas), profesi: petugas.profesi ?? "" };
  }

  async function konfirmasi(
    { pegawaiId, sandi }: KonfirmasiPetugasInput, syarat: SyaratPetugas, tujuan: string, actor: Actor,
  ): Promise<BuktiPetugasDTO> {
    const petugas = await petugasSah(pegawaiId, syarat, actor);
    const akun = await authDal.findAuthByPegawai(pegawaiId);
    if (!akun) throw tolak("pegawaiId", `${petugas.nama} belum punya akun, jadi tidak bisa mengonfirmasi`);
    const kini = clock.now();
    const hasil = await periksaSandi(akun, sandi, kini, authDal);
    if (hasil !== "cocok") throw tolak("sandi", GALAT_SANDI[hasil]);
    await authDal.hapusGagalMasuk(akun.id);
    const { bukti, sampai } = await terbitkanBukti({ pegawaiId, aktor: actor.userId, tujuan }, kini);
    return { ...petugas, bukti, sampai: sampai.toISOString() };
  }

  async function terima(bukti: string, syarat: SyaratPetugas, tujuan: string, actor: Actor): Promise<PetugasKedua> {
    const isi = await bacaBukti(bukti, clock.now());
    if (!isi || isi.aktor !== actor.userId || isi.tujuan !== tujuan) {
      throw tolak("petugasKedua", `Konfirmasi ${syarat.sebutan.toLowerCase()} sudah tidak berlaku. Minta konfirmasi sekali lagi.`);
    }
    return { ...(await petugasSah(isi.pegawaiId, syarat, actor)), bukti: isi.id };
  }

  return { konfirmasi, terima };
}

export const petugasKeduaService = makePetugasKeduaService();
