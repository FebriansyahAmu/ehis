import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { listObservasi } from "@/lib/api/observation";
import { adalahUuid } from "@/lib/core/uuid";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import type { ObservationDTO } from "@/lib/schemas/observation";

const BELUM_ADA: readonly ObservationDTO[] = [];

export function useVitalTerakhir(kunjunganId: string) {
  const ambil = useCallback(
    async (signal: AbortSignal) => (adalahUuid(kunjunganId) ? listObservasi(kunjunganId, signal) : []),
    [kunjunganId],
  );
  const { data, galat, memuat, muat } = useMuat(ambil);
  useSaatBerubah(useRecordVersion(kunjunganId, "observation"), muat);
  return { riwayat: data ?? BELUM_ADA, terakhir: data?.[0] ?? null, dimuat: data !== null, galat, memuat, muat };
}
