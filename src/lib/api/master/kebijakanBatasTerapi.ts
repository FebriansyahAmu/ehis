import { api } from "@/lib/api/client";
import type { KebijakanBatasTerapiDTO, KebijakanBatasTerapiInput } from "@/lib/schemas/master/kebijakanBatasTerapi";

const JALUR = "/master/profil-rs/kebijakan-batas-terapi";

export async function getKebijakanBatasTerapi(signal?: AbortSignal): Promise<KebijakanBatasTerapiDTO | null> {
  return (await api.get<KebijakanBatasTerapiDTO | null>(JALUR, { signal })).data;
}

export async function simpanKebijakanBatasTerapi(input: KebijakanBatasTerapiInput): Promise<KebijakanBatasTerapiDTO> {
  return (await api.put<KebijakanBatasTerapiDTO>(JALUR, input)).data;
}

export async function hapusKebijakanBatasTerapi(): Promise<void> {
  await api.del(JALUR);
}
