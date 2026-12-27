import { api } from "@/lib/api/client";
import type { HasilPerubahanDTO, MatriksLayananDTO, PerubahanLayananInput } from "@/lib/schemas/master/layananUnit/matriks";

const ALAMAT = "/master/layanan-unit";

export const muatMatriksLayanan = async (signal?: AbortSignal): Promise<MatriksLayananDTO> =>
  (await api.get<MatriksLayananDTO>(ALAMAT, { signal })).data;

export const ubahLayanan = async (perubahan: PerubahanLayananInput): Promise<HasilPerubahanDTO> =>
  (await api.patch<HasilPerubahanDTO>(ALAMAT, perubahan)).data;
