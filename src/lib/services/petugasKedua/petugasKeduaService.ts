import type { Actor } from "@/lib/auth/actor";
import { bacaBukti, terbitkanBukti } from "@/lib/auth/buktiPetugas";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as petugasDal from "@/lib/dal/petugasKedua/petugasKeduaDal";
import { Errors } from "@/lib/errors/appError";
import { PROFESI_CEK_NARKOTIKA, PROFESI_SAKSI, PROFESI_VERIFIKATOR_OBAT, petugasFarmasi } from "@/lib/petugas/petugasKedua";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { pinService } from "@/lib/services/pin/pinService";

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

export const PENERIMA_OBAT: SyaratPetugas = { profesi: PROFESI_VERIFIKATOR_OBAT, sebutan: "Petugas penerima" };

export const SAKSI_KEPUTUSAN: SyaratPetugas = { profesi: PROFESI_SAKSI, sebutan: "Saksi" };

const tolak = (medan: string, pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

export const petugasKeduaWajib = ({ sebutan }: SyaratPetugas, keperluan: string) =>
  tolak("petugasKedua", `${sebutan} wajib mengonfirmasi ${keperluan}`);

interface Lokasi {
  id?: string | null;
  kode?: string | null;
}

async function listPetugas(profesi: readonly string[], { id, kode }: Lokasi): Promise<PetugasPilihanDTO[]> {
  return (await petugasDal.listAktif(profesi)).map((p) => ({
    pegawaiId: p.id,
    nama: namaTampilPegawai(p),
    profesi: p.profesi ?? "",
    diRuangan: p.penugasanRuangan.some(({ location }) => location.id === id || location.kode === kode),
    punyaPin: !!p.user?.pinDiaturAt,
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
    { pegawaiId, pin, sandi }: KonfirmasiPetugasInput, syarat: SyaratPetugas, tujuan: string, actor: Actor,
  ): Promise<BuktiPetugasDTO> {
    const petugas = await petugasSah(pegawaiId, syarat, actor);
    await pinService.konfirmasi(pegawaiId, { pin, sandi });
    const { bukti, sampai } = await terbitkanBukti({ pegawaiId, aktor: actor.userId, tujuan }, clock.now());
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
