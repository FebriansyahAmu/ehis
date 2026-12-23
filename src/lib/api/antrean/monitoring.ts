import { api } from "@/lib/api/client";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { KirimUlangDTO, KirimUlangInput, KoreksiWaktuInput, ModeKirim } from "@/lib/schemas/antrean/monitoring";
import type { HalamanAntrean, SaringHalaman } from "./antrean";

export interface HalamanMonitoring extends HalamanAntrean {
  mode: ModeKirim;
}

export async function listMonitoring(saring: SaringHalaman, signal?: AbortSignal): Promise<HalamanMonitoring> {
  const { data, meta } = await api.get<AntreanDTO[]>("/antrean/monitoring", { query: { ...saring }, signal });
  return { items: data, ...(meta as Omit<HalamanMonitoring, "items">) };
}

export async function kirimUlangTask(input: KirimUlangInput): Promise<KirimUlangDTO> {
  return (await api.post<KirimUlangDTO>("/antrean/monitoring/kirim-ulang", input)).data;
}

export async function koreksiWaktuTask(taskId: string, input: KoreksiWaktuInput): Promise<void> {
  await api.patch(`/antrean/task/${encodeURIComponent(taskId)}/waktu`, input);
}
