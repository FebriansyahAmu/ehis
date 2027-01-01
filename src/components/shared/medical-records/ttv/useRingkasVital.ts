import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { getRingkasVital } from "@/lib/api/observation";
import { adalahUuid } from "@/lib/core/uuid";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import type { RingkasVitalDTO } from "@/lib/schemas/observation";

export function useRingkasVital(kunjunganId: string) {
  const ambil = useCallback(
    async (signal: AbortSignal): Promise<RingkasVitalDTO | null> => (adalahUuid(kunjunganId) ? getRingkasVital(kunjunganId, signal) : null),
    [kunjunganId],
  );
  const { data: ringkas, galat, memuat, segar, muat } = useMuat<RingkasVitalDTO | null>(ambil);
  useSaatBerubah(useRecordVersion(kunjunganId, "observation"), muat);
  return { ringkas, dimuat: segar || ringkas !== null, galat, memuat, muat };
}
