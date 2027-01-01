import type { Actor } from "@/lib/auth/actor";
import { petugasArea } from "@/lib/auth/aksesArea";
import { canAccessUnit } from "@/lib/auth/careUnit";
import * as papanDal from "@/lib/dal/intensif/papanDal";
import { Errors } from "@/lib/errors/appError";
import { areaKelas } from "@/lib/kunjungan/areaRawat";
import { LABEL_KELAS, ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import type { PindahanDTO } from "@/lib/schemas/intensif/keluar";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { susunIdentitas } from "./identitas";

const namaAsal = ({ dariRuanganNama, dariKelas }: { dariRuanganNama: string | null; dariKelas: string | null }): string =>
  dariRuanganNama ?? (ruangIntensif(dariKelas) ? LABEL_KELAS[dariKelas] : "Ruangan intensif");

async function daftar(actor: Actor, kini = new Date()): Promise<PindahanDTO[]> {
  if (!canAccessUnit(actor, "RawatInap")) throw Errors.forbidden("Daftar pindahan hanya untuk petugas rawat inap");
  const pindahan = (await papanDal.listPindahan()).filter(({ kunjungan, keKelas }) => petugasArea(actor, areaKelas(kunjungan.unit, keKelas)));
  const namaDpjp = await muatNamaDpjp(pindahan.map(({ kunjungan }) => kunjungan.dpjpId));
  return pindahan.map((m) => ({
    ...susunIdentitas(m.kunjungan, namaDpjp, kini),
    mutasiId: m.id,
    dari: namaAsal(m),
    ke: m.keRuanganNama,
    bedKode: m.keBedKode,
    sejakAt: m.diajukanAt.toISOString(),
    alasan: m.alasan,
    lembarTerisi: m.lembarDiisiAt !== null,
  }));
}

export const pindahanService = { daftar };
