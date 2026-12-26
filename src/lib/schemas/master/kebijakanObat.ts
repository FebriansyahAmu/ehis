import { z } from "zod";
import { KELOMPOK_BERHENTI, type KelompokBerhenti } from "@/lib/resep/obatBerjalan";

export const KebijakanObatInput = z.object({
  berhentiOtomatis: z.array(z.enum(KELOMPOK_BERHENTI)).max(KELOMPOK_BERHENTI.length),
});
export type KebijakanObatInput = z.infer<typeof KebijakanObatInput>;

export interface KebijakanObatDTO {
  berhentiOtomatis: KelompokBerhenti[];
}
