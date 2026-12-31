import { api } from "@/lib/api/client";
import type { PenilaianIntensifDTO, PenilaianStateDTO, SimpanPenilaianInput } from "@/lib/schemas/intensif/penilaian";

const jalur = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/penilaian-intensif`;

export async function getPenilaianIntensif(kunjunganId: string, signal?: AbortSignal): Promise<PenilaianStateDTO> {
  const { data } = await api.get<PenilaianStateDTO>(jalur(kunjunganId), { signal });
  return data;
}

export async function simpanPenilaianIntensif(kunjunganId: string, input: SimpanPenilaianInput, idempotencyKey: string): Promise<PenilaianIntensifDTO> {
  const { data } = await api.post<PenilaianIntensifDTO>(jalur(kunjunganId), input, { idempotencyKey });
  return data;
}

export async function konfirmasiPenilaianIntensif(kunjunganId: string, penilaianId: string): Promise<PenilaianIntensifDTO> {
  const { data } = await api.post<PenilaianIntensifDTO>(`${jalur(kunjunganId)}/${encodeURIComponent(penilaianId)}/konfirmasi`);
  return data;
}
