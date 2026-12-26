import { api } from "@/lib/api/client";
import type { BatchDitemukanDTO, LacakBatchDTO, PenerimaBatchQuery } from "@/lib/schemas/farmasi/lacakBatch";

export type { AsalBarang, BatchDitemukanDTO, LacakBatchDTO, PenerimaBatchDTO, SisaBatchDTO } from "@/lib/schemas/farmasi/lacakBatch";

export async function cariBatch(q: string, signal?: AbortSignal): Promise<BatchDitemukanDTO[]> {
  const { data } = await api.get<BatchDitemukanDTO[]>("/farmasi/batch", { query: { q }, signal });
  return data;
}

export async function getPenerimaBatch({ jenis, itemId, batchNo }: PenerimaBatchQuery, signal?: AbortSignal): Promise<LacakBatchDTO> {
  const { data } = await api.get<LacakBatchDTO>("/farmasi/batch/pasien", { query: { jenis, itemId, batchNo }, signal });
  return data;
}
