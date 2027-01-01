import { z } from "zod";

export const MAKS_KRITERIA = 3000;
export const MAKS_SK = 100;

export const KebijakanBatasTerapiInput = z.strictObject({
  nomorSk: z.string().trim().min(1, "Isi nomor SK Direktur").max(MAKS_SK, `Paling banyak ${MAKS_SK} huruf`),
  tanggalSk: z.iso.date("Isi tanggal SK"),
  kriteria: z.string().trim().min(1, "Tulis kriterianya").max(MAKS_KRITERIA, `Paling banyak ${MAKS_KRITERIA} huruf`),
});
export type KebijakanBatasTerapiInput = z.infer<typeof KebijakanBatasTerapiInput>;

export type KebijakanBatasTerapiDTO = KebijakanBatasTerapiInput;
