import { api } from "@/lib/api/client";
import type { KirimUlangDTO, KirimUlangInput, KoreksiWaktuInput, MonitoringDTO } from "@/lib/schemas/antrean/monitoring";

export async function getMonitoring(tanggal?: string, signal?: AbortSignal): Promise<MonitoringDTO> {
  return (await api.get<MonitoringDTO>("/antrean/monitoring", { query: { tanggal }, signal })).data;
}

export async function kirimUlangTask(input: KirimUlangInput = {}): Promise<KirimUlangDTO> {
  return (await api.post<KirimUlangDTO>("/antrean/monitoring/kirim-ulang", input)).data;
}

export async function koreksiWaktuTask(taskId: string, input: KoreksiWaktuInput): Promise<void> {
  await api.patch(`/antrean/task/${encodeURIComponent(taskId)}/waktu`, input);
}
