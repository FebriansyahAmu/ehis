import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { listResep, type ResepOrderDTO } from "@/lib/api/resep/resep";
import { adalahUuid } from "@/lib/core/uuid";

export function useResepKunjungan(kunjunganId: string, versi: number) {
  const tersimpan = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal) => (tersimpan ? listResep(kunjunganId, signal) : []),
    [kunjunganId, tersimpan],
  );
  const muatan = useMuat<ResepOrderDTO[]>(ambil);
  const { terkini, muat, ganti } = muatan;
  useSaatBerubah(versi, muat);

  function perbarui(order: ResepOrderDTO) {
    if (!terkini.current) return;
    if (ganti(terkini.current.map((o) => (o.id === order.id ? order : o)))) void muat();
  }

  return { ...muatan, tersimpan, perbarui };
}

export type ResepKunjungan = ReturnType<typeof useResepKunjungan>;
