import { api } from "@/lib/api/client";
import type { KebijakanObatDTO, KebijakanObatInput } from "@/lib/schemas/master/kebijakanObat";

const JALUR = "/master/profil-rs/kebijakan-obat";

export async function getKebijakanObat(signal?: AbortSignal): Promise<KebijakanObatDTO> {
  const { data } = await api.get<KebijakanObatDTO>(JALUR, { signal });
  return data;
}

export async function simpanKebijakanObat(input: KebijakanObatInput): Promise<KebijakanObatDTO> {
  const { data } = await api.put<KebijakanObatDTO>(JALUR, input);
  return data;
}
