import { useMemo } from "react";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import { useMuat } from "@/hooks/useMuat";
import { listDpjpTersediaLoket } from "@/lib/api/master/dpjpTersedia";

const ambil = (signal: AbortSignal) => listDpjpTersediaLoket(signal);

export function useDokterSpri(dpjpPegawaiId: string | null) {
  const { data, galat, muat } = useMuat(ambil);
  const aktif = useMemo(() => data?.filter((d) => d.aktif) ?? null, [data]);
  const pilihan = useMemo<DaftarDokter>(() => ({
    data: aktif?.map(({ pegawaiId, nama, spesialistik }) => ({
      pegawaiId, nama, spesialistik, dpjp: pegawaiId === dpjpPegawaiId, diRuangan: false,
    })) ?? null,
    galat,
    muat,
  }), [aktif, dpjpPegawaiId, galat, muat]);
  return { semua: data, aktif, pilihan };
}
