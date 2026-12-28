import { api } from "@/lib/api/client";
import type { HasilPerubahanDTO, MatriksDTO, PerubahanMatriks } from "@/lib/schemas/master/matriks/matriks";

export type AlamatMatriks = "/master/layanan-unit" | "/master/ketersediaan-farmasi";

export const muatMatriks = async (alamat: AlamatMatriks, signal?: AbortSignal): Promise<MatriksDTO> =>
  (await api.get<MatriksDTO>(alamat, { signal })).data;

export const ubahMatriks = async (alamat: AlamatMatriks, perubahan: PerubahanMatriks): Promise<HasilPerubahanDTO> =>
  (await api.patch<HasilPerubahanDTO>(alamat, perubahan)).data;
