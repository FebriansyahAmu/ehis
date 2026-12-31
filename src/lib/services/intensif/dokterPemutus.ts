import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { resolveActorNama } from "@/lib/services/actorName";
import { cariDpjp, pastikanDokter, type DokterTerdaftar } from "@/lib/services/dokterKunjungan/dokterKunjunganService";

export interface SumberDokter {
  dokterAktif?: typeof cariDpjp;
  dokterDipilih?: typeof pastikanDokter;
  namaPetugas?: typeof resolveActorNama;
}

export const galatIsian = (fields: Readonly<Record<string, string>>) => Errors.validation(Object.values(fields)[0], { fields });

export function makeDokterPemutus({ dokterAktif = cariDpjp, dokterDipilih = pastikanDokter, namaPetugas = resolveActorNama }: SumberDokter = {}) {
  async function sendiri({ pegawaiId }: Actor): Promise<DokterTerdaftar | null> {
    const dokter = pegawaiId ? await dokterAktif(pegawaiId) : null;
    return dokter && { pegawaiId: dokter.pegawaiId, nama: dokter.nama };
  }

  async function dipilih(pegawaiId: string | null): Promise<DokterTerdaftar> {
    if (!pegawaiId) throw galatIsian({ dokterPegawaiId: "Pilih dokter yang memutuskan" });
    return dokterDipilih(pegawaiId, "Dokter yang memutuskan", "dokterPegawaiId");
  }

  async function catat(actor: Actor, dokterPegawaiId: string | null, kini: Date) {
    const dokterIni = await sendiri(actor);
    const [dokter, penilai] = await Promise.all([dokterIni ?? dipilih(dokterPegawaiId), namaPetugas(actor)]);
    return {
      penilai,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      dokter: dokter.nama,
      dokterPegawaiId: dokter.pegawaiId,
      disetujuiAt: dokterIni ? kini : null,
      disetujuiUserId: dokterIni ? actor.userId : null,
    };
  }

  return { sendiri, catat };
}
