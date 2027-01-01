import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { catatCairan, getIntakeOutput, setIOTarget, setIwlManual } from "@/lib/api/intakeOutput/intakeOutput";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import type { CatatCairanInput, IOTargetInput, IwlManualInput } from "@/lib/schemas/intakeOutput/intakeOutput";

export const simpanCairan = (kunjunganId: string, isi: CatatCairanInput, jamIsian: string | null) =>
  kirimSekali(`cairan:${kunjunganId}`, isi, (input, id) => catatCairan(kunjunganId, input, id), { ...isi, waktu: jamIsian });

export const simpanTarget = (kunjunganId: string, isi: IOTargetInput) =>
  kirimSekali(`target-cairan:${kunjunganId}`, isi, (input, id) => setIOTarget(kunjunganId, input, id));

export const simpanIwl = (kunjunganId: string, isi: IwlManualInput) =>
  kirimSekali(`iwl:${kunjunganId}`, isi, (input, id) => setIwlManual(kunjunganId, input, id));

export function useCairan(kunjunganId: string) {
  const ambil = useCallback((signal: AbortSignal) => getIntakeOutput(kunjunganId, signal), [kunjunganId]);
  const { data, galat, muat } = useMuat(ambil);
  useSaatBerubah(useRecordVersion(kunjunganId, "cairan"), muat);
  return { data, galat, muat };
}
