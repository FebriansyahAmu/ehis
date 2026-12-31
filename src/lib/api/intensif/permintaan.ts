import { api } from "@/lib/api/client";
import type { JawabanIntensifDTO } from "@/lib/schemas/intensif/jawaban";
import type { JawabInput, PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";

const jalur = (kunjunganId: string) => `/intensif/permintaan/${encodeURIComponent(kunjunganId)}`;

export async function getPermintaanIntensif(kunjunganId: string, signal?: AbortSignal): Promise<PermintaanStateDTO> {
  const { data } = await api.get<PermintaanStateDTO>(jalur(kunjunganId), { signal });
  return data;
}

export async function jawabPermintaanIntensif(kunjunganId: string, input: JawabInput, idempotencyKey: string): Promise<JawabanIntensifDTO> {
  const { data } = await api.post<JawabanIntensifDTO>(jalur(kunjunganId), input, { idempotencyKey });
  return data;
}

export async function catatTibaIntensif(kunjunganId: string, mutasiId: string | null): Promise<void> {
  await api.post(`${jalur(kunjunganId)}/tiba`, { mutasiId });
}

export async function konfirmasiIntensif(penilaianId: string): Promise<void> {
  await api.post(`/intensif/konfirmasi/${encodeURIComponent(penilaianId)}`);
}
