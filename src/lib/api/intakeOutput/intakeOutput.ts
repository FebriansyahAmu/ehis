import { api } from "@/lib/api/client";
import type { IwlManual } from "@/lib/cairan/balans";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type {
  BatalCairanInput, CairanBerjalanDTO, CatatCairanInput, IOEntryDTO, IOTargetDTO, IOTargetInput, IntakeOutputDTO, IwlManualInput,
} from "@/lib/schemas/intakeOutput/intakeOutput";

const base = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/intake-output`;

async function kirim<T>(kunjunganId: string, jalur: string, isi: unknown, idempotencyKey?: string): Promise<T> {
  const { data } = await api.post<T>(`${base(kunjunganId)}${jalur}`, isi, { idempotencyKey });
  emitRecordChange(kunjunganId, "cairan");
  return data;
}

export async function getIntakeOutput(kunjunganId: string, signal?: AbortSignal): Promise<IntakeOutputDTO> {
  return (await api.get<IntakeOutputDTO>(base(kunjunganId), { signal })).data;
}

export async function getCairanBerjalan(kunjunganId: string, signal?: AbortSignal): Promise<CairanBerjalanDTO> {
  return (await api.get<CairanBerjalanDTO>(`${base(kunjunganId)}/berjalan`, { signal })).data;
}

export const catatCairan = (kunjunganId: string, input: CatatCairanInput, idempotencyKey: string) =>
  kirim<IOEntryDTO[]>(kunjunganId, "", input, idempotencyKey);

export const batalkanCairan = (kunjunganId: string, itemId: string, input: BatalCairanInput) =>
  kirim<IOEntryDTO>(kunjunganId, `/${encodeURIComponent(itemId)}/batalkan`, input);

export const setIOTarget = (kunjunganId: string, input: IOTargetInput, idempotencyKey: string) =>
  kirim<IOTargetDTO>(kunjunganId, "/target", input, idempotencyKey);

export const setIwlManual = (kunjunganId: string, input: IwlManualInput, idempotencyKey: string) =>
  kirim<IwlManual>(kunjunganId, "/iwl", input, idempotencyKey);
