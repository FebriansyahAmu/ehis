import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/master/rsProfilDal";
import { BERHENTI_BAWAAN, KELOMPOK_BERHENTI } from "@/lib/resep/obatBerjalan";
import type { KebijakanObatDTO, KebijakanObatInput } from "@/lib/schemas/master/kebijakanObat";
import { rsProfilService } from "./rsProfilService";

export function makeKebijakanObatService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function muat(): Promise<KebijakanObatDTO> {
    const tersimpan: readonly string[] = await dal.obatBerhentiOtomatis() ?? BERHENTI_BAWAAN;
    return { berhentiOtomatis: KELOMPOK_BERHENTI.filter((k) => tersimpan.includes(k)) };
  }

  async function simpan({ berhentiOtomatis }: KebijakanObatInput, actor: Actor): Promise<KebijakanObatDTO> {
    await rsProfilService.ensureRow(actor);
    await dal.simpanObatBerhentiOtomatis([...new Set(berhentiOtomatis)], actor.pegawaiId);
    return muat();
  }

  return { muat, simpan };
}

export const kebijakanObatService = makeKebijakanObatService();
