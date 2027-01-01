import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import type { MutasiEntity } from "@/lib/dal/mutasiDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { kekurangan, keluarIntensif, perluAlasanMalam, susunSyarat, tulisKekurangan } from "@/lib/intensif/keluar";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import { rsParts } from "@/lib/time/rsTime";
import { keKeadaan, muatBahanKeluar } from "./bahanKeluar";

type Kepergian = Pick<MutasiEntity, "kunjunganId" | "dariKelas" | "keKelas" | "lembarDiisiAt">;

async function pastikanSyaratLengkap(pindah: Kepergian, kini: Date, tx: Tx): Promise<void> {
  const { kunjunganId, dariKelas, keKelas } = pindah;
  if (!keluarIntensif(dariKelas, keKelas)) return;
  const kunjungan = await penilaianDal.kunjungan(kunjunganId, tx);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  const kurang = kekurangan(susunSyarat(keKeadaan(await muatBahanKeluar(kunjungan, dariKelas, kini, tx), pindah), kini));
  if (kurang.length === 0) return;
  throw Errors.forbiddenState(`Pasien belum bisa keluar dari ${LABEL_KELAS[dariKelas]}. ${tulisKekurangan(kurang)}. Lengkapi di menu Keluar Intensif pada rekam medisnya.`);
}

export async function pastikanBolehKeluar(pindah: Kepergian, alasanMalam: string | null, kini: Date, tx: Tx): Promise<string | null> {
  await pastikanSyaratLengkap(pindah, kini, tx);
  if (!perluAlasanMalam(pindah.dariKelas, pindah.keKelas, rsParts(kini).hour)) return null;
  if (!alasanMalam) throw galatIsian({ alasanMalam: "Pasien dipindah antara pukul 19.00 dan 07.00. Tulis alasannya." });
  return alasanMalam;
}
