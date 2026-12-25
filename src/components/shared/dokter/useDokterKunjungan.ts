import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { listDokterKunjungan, type DokterKunjunganDTO } from "@/lib/api/dokterKunjungan/dokterKunjungan";

export interface DaftarDokter {
  data: DokterKunjunganDTO[] | null;
  galat: string | null;
  muat: () => Promise<void>;
}

const dokterDemo = (nama: string): DokterKunjunganDTO[] =>
  nama ? [{ pegawaiId: "demo", nama, spesialistik: null, dpjp: true, diRuangan: true }] : [];

export function useDokterKunjungan(kunjunganId: string | null, dpjpDemo = ""): DaftarDokter {
  const ambil = useCallback(
    async (signal: AbortSignal) => (kunjunganId ? listDokterKunjungan(kunjunganId, signal) : dokterDemo(dpjpDemo)),
    [kunjunganId, dpjpDemo],
  );
  return useMuat(ambil);
}
