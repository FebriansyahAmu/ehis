import { bolehAkses, type Akses, type AksiAkses, type Jalur } from "@/lib/akses/hakAkses";
import type { RincianPenolakan } from "@/lib/akses/penolakan";
import { punyaIzin, type Actor } from "@/lib/auth/actor";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors, type AppError } from "@/lib/errors/appError";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { periksaAkses } from "@/lib/services/akses/aksesPasien";

export type KunjunganDimuat = NonNullable<kunjunganDal.KunjunganEntity>;

interface OpsiMuat {
  aksi?: AksiAkses;
  jalurTambahan?: readonly Jalur[];
  onDenied?: (kunjungan: KunjunganDimuat) => void;
}

export interface KunjunganBerhak {
  kunjungan: KunjunganDimuat;
  akses: Akses;
}

const tidakDitemukan = (): AppError => Errors.notFound("Kunjungan tidak ditemukan");

function penolakan(actor: Actor, { id, areaRawat }: KunjunganDimuat, aksi: AksiAkses, { dirawat, dalamUnit }: Akses): AppError {
  if (!punyaIzin(actor, "clinical.rekammedis", "read") || !(dirawat || dalamUnit)) return tidakDitemukan();
  const tempat = `Pasien ini ${dirawat ? "dirawat" : "terakhir dirawat"} di ${HALAMAN_AREA[areaRawat].label}`;
  const rincian: RincianPenolakan = { aksesDitolak: { kunjunganId: id, area: areaRawat, bisaDarurat: dirawat } };
  return Errors.forbidden(
    aksi === "tulis" ? `${tempat}, jadi rekam medisnya tidak bisa Anda ubah. Isian ini belum tersimpan.` : `${tempat}, di luar bagian Anda.`,
    rincian,
  );
}

export async function muatKunjungan(
  kunjunganId: string, actor: Actor, { aksi = "baca", jalurTambahan, onDenied }: OpsiMuat = {}, tx?: Tx,
): Promise<KunjunganBerhak> {
  const kunjungan = await kunjunganDal.findById(kunjunganId, tx);
  if (!kunjungan) throw tidakDitemukan();
  const akses = await periksaAkses(actor, kunjungan, tx);
  if (!bolehAkses(akses, aksi, jalurTambahan)) {
    onDenied?.(kunjungan);
    throw penolakan(actor, kunjungan, aksi, akses);
  }
  return { kunjungan, akses };
}

export const loadKunjunganInScope = async (kunjunganId: string, actor: Actor, tx?: Tx): Promise<KunjunganDimuat> =>
  (await muatKunjungan(kunjunganId, actor, {}, tx)).kunjungan;
