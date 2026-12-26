import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { adalahUuid } from "@/lib/core/uuid";

export type DaftarOrder<T> = (kunjunganId: string, signal: AbortSignal) => Promise<T[]>;

export function useRiwayatOrder<T extends { id: string }>(kunjunganId: string, versi: number, daftar: DaftarOrder<T>) {
  const tersimpan = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal) => (tersimpan ? daftar(kunjunganId, signal) : []),
    [kunjunganId, tersimpan, daftar],
  );
  const muatan = useMuat<T[]>(ambil);
  const { terkini, muat, ganti } = muatan;
  useSaatBerubah(versi, muat);

  function perbarui(order: T) {
    if (!terkini.current) return;
    if (ganti(terkini.current.map((o) => (o.id === order.id ? order : o)))) void muat();
  }

  return { ...muatan, tersimpan, perbarui };
}

export type MuatanRiwayat<T extends { id: string }> = ReturnType<typeof useRiwayatOrder<T>>;
