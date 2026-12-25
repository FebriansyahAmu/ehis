import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { getDiagnosa } from "@/lib/api/diagnosa/diagnosa";
import { listTindakanTersedia, type TindakanTersediaDTO } from "@/lib/api/master/tindakanTersedia";

const TANPA_TINDAKAN: TindakanTersediaDTO[] = [];
const TANPA_DIAGNOSA: string[] = [];

const ambilKatalog = (signal: AbortSignal) => listTindakanTersedia({}, signal);

export function useReferensiIc(kunjunganId: string | null) {
  const ambilDiagnosa = useCallback(async (signal: AbortSignal) => {
    if (!kunjunganId) return TANPA_DIAGNOSA;
    const { items } = await getDiagnosa(kunjunganId, signal);
    return items.map((d) => `${d.namaDiagnosis} (${d.kodeIcd10})`);
  }, [kunjunganId]);

  return {
    katalog: useMuat(ambilKatalog).data ?? TANPA_TINDAKAN,
    diagnosa: useMuat(ambilDiagnosa).data ?? TANPA_DIAGNOSA,
  };
}
