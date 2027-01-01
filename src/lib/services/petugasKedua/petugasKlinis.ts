import type { Actor } from "@/lib/auth/actor";
import * as petugasDal from "@/lib/dal/petugasKedua/petugasKeduaDal";
import { PROFESI_SAKSI } from "@/lib/petugas/petugasKedua";

export const petugasKlinis = async ({ pegawaiId }: Actor): Promise<boolean> =>
  pegawaiId !== null && (await petugasDal.findAktif(pegawaiId, PROFESI_SAKSI)) !== null;
