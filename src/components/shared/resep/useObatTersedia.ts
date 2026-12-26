import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { listObatTersedia, type ObatTersediaDTO } from "@/lib/api/master/obatTersedia";

const BELUM_ADA: ObatTersediaDTO[] = [];

export function useObatTersedia() {
  const ambil = useCallback((signal: AbortSignal) => listObatTersedia({}, signal), []);
  const { data, galat, muat } = useMuat(ambil);
  return { obat: data ?? BELUM_ADA, adaData: !!data, galat, muat };
}
