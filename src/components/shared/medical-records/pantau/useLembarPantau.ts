import { useCallback } from "react";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { getLembarPantau, type LembarPantauDTO } from "@/lib/api/intensif/pantau";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { useRecordVersion } from "@/lib/realtime/recordBus";

const INGATAN_LEMBAR = makeIngatan<LembarPantauDTO>({ maks: 4 });
const JEDA_MS = 60_000;

export function useLembarPantau(kunjunganId: string, tanggal: string | null) {
  const ambil = useCallback(
    (signal: AbortSignal, _lama: LembarPantauDTO | null, latar: boolean) => getLembarPantau(kunjunganId, tanggal, signal, latar),
    [kunjunganId, tanggal],
  );
  const { data, galat, muat, segarkan } = useMuatIngat(INGATAN_LEMBAR, `${kunjunganId}:${tanggal ?? ""}`, ambil);
  useBerkala(segarkan, JEDA_MS);
  useSaatBerubah(useRecordVersion(kunjunganId, "observation"), muat);
  useSaatBerubah(useRecordVersion(kunjunganId, "cairan"), muat);
  const sesuai = data !== null && data.tanggal === (tanggal ?? data.tanggalAkhir);
  return { data, galat, muat, sesuai };
}
