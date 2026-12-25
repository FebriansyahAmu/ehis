import { useCallback, useMemo } from "react";
import { useMuat } from "@/hooks/useMuat";
import { getTrenLab } from "@/lib/api/lab/trenLab";
import { nilaiSebelumnya, type NilaiSebelumnya } from "@/lib/lab/trenHasil";

const BELUM_ADA: ReadonlyMap<string, NilaiSebelumnya> = new Map();

export function useTrenLab(labOrderId: string) {
  return useMuat(useCallback((signal: AbortSignal) => getTrenLab(labOrderId, signal), [labOrderId]));
}

export function useHasilSebelumnya(labOrderId: string) {
  const { data, galat, muat } = useTrenLab(labOrderId);
  const sebelumnya = useMemo(() => (data ? nilaiSebelumnya(data) : BELUM_ADA), [data]);
  return { sebelumnya, galat, muat };
}
