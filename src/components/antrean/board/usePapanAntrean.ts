import { useCallback } from "react";
import type { DaftarAntrean } from "@/lib/antrean/papan/papan";
import { posLayanan } from "@/lib/antrean/pengaturan/pengaturan";
import { listAntrean, semuaHalaman } from "@/lib/api/antrean/antrean";
import { listPos } from "@/lib/api/antrean/pengaturan";
import { sesiLoket } from "@/lib/api/antrean/sesiLoket";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { useAntreanBerkala, type AmbilAntrean } from "../shared/useAntreanBerkala";
import { MAKS_HARI } from "./boardShared";

interface DataLoket {
  sesi: SesiLoketDTO[];
  pos: PosDTO[];
}

export interface Papan extends DataLoket {
  antrean: DaftarAntrean;
}

const ingatanPapan = makeIngatan<Papan>({ maks: MAKS_HARI });

export function usePapanAntrean(
  tanggal: string,
  { lihatLoket, lihatPos }: { lihatLoket: boolean; lihatPos: boolean },
  jedaMs?: number,
) {
  const ambil = useCallback<AmbilAntrean<DataLoket>>(
    async ({ sejak, lama, signal }) => {
      const muatPos = async () => (sejak && lama ? lama.pos : posLayanan(await listPos(signal), "Admisi"));
      const [{ items }, sesi, pos] = await Promise.all([
        semuaHalaman((halaman) => listAntrean({ ...halaman, tanggal, diubahSejak: sejak }, signal)),
        lihatLoket ? sesiLoket.Admisi.list(signal) : [],
        lihatPos ? muatPos() : [],
      ]);
      return { antrean: items, lain: { sesi, pos } };
    },
    [tanggal, lihatLoket, lihatPos],
  );

  const { isi: papan, ...lain } = useAntreanBerkala(ambil, {
    jedaMs,
    ingatan: ingatanPapan,
    kunci: [tanggal, lihatLoket, lihatPos].join("|"),
  });
  return { papan, ...lain };
}

export type PapanAntrean = ReturnType<typeof usePapanAntrean>;
