import { alasanTidakHadir } from "@/lib/antrean/aturan/tidakHadir";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { sepTerbit } from "@/lib/sep/sepTerbit";
import { pembatalanService } from "@/lib/services/kunjungan/pembatalanService";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import type { Pelaku } from "./pelaku";

const SEP_MASIH_TERBIT =
  "SEP pasien ini sudah terbit. Hapus SEP-nya di V-Claim dahulu, lalu batalkan kunjungannya dari data pasien";

interface Deps {
  mesin?: Pick<MesinAntrean, "langkahWajib">;
  gugurkan?: typeof pembatalanService.gugurkan;
}

export function makeTidakHadirService(deps: Deps = {}) {
  const mesin = deps.mesin ?? mesinAntrean;
  const gugurkan = deps.gugurkan ?? pembatalanService.gugurkan;

  async function gugurkanKunjungan(id: string, alasan: string, tx: Tx): Promise<void> {
    const kunjungan = await kunjunganDal.findById(id, tx);
    if (!kunjungan || kunjungan.status === "Cancelled") return;
    if (sepTerbit(kunjungan.sep)) throw Errors.forbiddenState(SEP_MASIH_TERBIT);
    await gugurkan(kunjungan, alasan, tx);
  }

  async function tandai(a: AntreanEntity, pelaku: Pelaku, tx: Tx, loketId?: string): Promise<AntreanEntity> {
    const alasan = alasanTidakHadir(a.status as StatusAntrean);
    if (a.kunjungan) await gugurkanKunjungan(a.kunjungan.id, alasan, tx);
    const opsi = { loketId, keterangan: alasan, patch: { alasanBatal: alasan } };
    return mesin.langkahWajib(a, "tidakHadir", pelaku, tx, opsi);
  }

  return { tandai };
}

export const tidakHadirService = makeTidakHadirService();
