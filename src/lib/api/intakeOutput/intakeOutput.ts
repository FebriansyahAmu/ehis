import { api } from "@/lib/api/client";
import type { IwlManual } from "@/lib/cairan/balans";
import type {
  IOEntryDTO, IOEntryInput, IOTargetDTO, IOTargetInput, IntakeOutputDTO, IwlManualInput,
} from "@/lib/schemas/intakeOutput/intakeOutput";

const base = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/intake-output`;

export async function getIntakeOutput(kunjunganId: string, signal?: AbortSignal): Promise<IntakeOutputDTO> {
  return (await api.get<IntakeOutputDTO>(base(kunjunganId), { signal })).data;
}

export async function addIOEntry(kunjunganId: string, input: IOEntryInput, idempotencyKey: string): Promise<IOEntryDTO> {
  return (await api.post<IOEntryDTO>(base(kunjunganId), input, { idempotencyKey })).data;
}

export async function deleteIOEntry(kunjunganId: string, itemId: string): Promise<void> {
  await api.del(`${base(kunjunganId)}/${encodeURIComponent(itemId)}`);
}

export async function setIOTarget(kunjunganId: string, input: IOTargetInput, idempotencyKey: string): Promise<IOTargetDTO> {
  return (await api.post<IOTargetDTO>(`${base(kunjunganId)}/target`, input, { idempotencyKey })).data;
}

export async function setIwlManual(kunjunganId: string, input: IwlManualInput, idempotencyKey: string): Promise<IwlManual> {
  return (await api.post<IwlManual>(`${base(kunjunganId)}/iwl`, input, { idempotencyKey })).data;
}
