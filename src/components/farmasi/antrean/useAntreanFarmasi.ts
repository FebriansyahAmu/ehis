import { useCallback, useMemo } from "react";
import { useAntreanBerkala, type AmbilAntrean } from "@/components/antrean/shared/useAntreanBerkala";
import { antreanPerKunjungan, susunAntreanFarmasi, type AntreanFarmasi } from "@/lib/antrean/farmasi/antreanFarmasi";
import { listAntrean, semuaHalaman } from "@/lib/api/antrean/antrean";
import { listPosFarmasi, sesiLoket } from "@/lib/api/antrean/sesiLoket";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";

const JEDA_MS = 15_000;
const KOSONG: AntreanFarmasi[] = [];

interface DataLoket {
  sesi: SesiLoketDTO[];
  pos: PosDTO[];
}

export function useAntreanFarmasi(tanggal: string, boleh: boolean) {
  const ambil = useCallback<AmbilAntrean<DataLoket>>(
    async ({ sejak, lama, signal }) => {
      if (!boleh) return { antrean: [], lain: { sesi: [], pos: [] } };
      const [{ items }, sesi, pos] = await Promise.all([
        semuaHalaman((halaman) => listAntrean({ ...halaman, tanggal, diubahSejak: sejak }, signal)),
        sesiLoket.Farmasi.list(signal),
        sejak && lama ? lama.pos : listPosFarmasi(signal),
      ]);
      return { antrean: items, lain: { sesi, pos } };
    },
    [tanggal, boleh],
  );
  const { isi, ...lain } = useAntreanBerkala(ambil, { jedaMs: JEDA_MS });
  const antrean = isi?.antrean;
  const daftar = useMemo(() => (antrean ? susunAntreanFarmasi(antrean) : KOSONG), [antrean]);
  const perKunjungan = useMemo(() => antreanPerKunjungan(antrean?.values() ?? []), [antrean]);
  return { ...lain, loket: isi, daftar, perKunjungan };
}

export type DataAntreanFarmasi = ReturnType<typeof useAntreanFarmasi>;
