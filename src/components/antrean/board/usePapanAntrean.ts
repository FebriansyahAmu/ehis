import { useCallback, useEffect, useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import {
  gabungAntrean,
  gantiAntrean,
  mulaiMuat,
  perubahanTerakhir,
  type DaftarAntrean,
} from "@/lib/antrean/papan/papan";
import { listAntrean } from "@/lib/api/antrean/antrean";
import { listPos } from "@/lib/api/antrean/pengaturan";
import { listSesiLoket } from "@/lib/api/antrean/sesiLoket";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";

const JEDA_MS = 10_000;
const JEDA_PENUH_MS = 10 * 60_000;
const PER_HALAMAN = 200;

export interface Papan {
  antrean: DaftarAntrean;
  sesi: SesiLoketDTO[];
  pos: PosDTO[];
}

type Cara = "penuh" | "perubahan";

async function muatHalaman(diubahSejak: string | undefined, signal: AbortSignal): Promise<AntreanDTO[]> {
  const semua: AntreanDTO[] = [];
  let cursor: string | undefined;
  do {
    const halaman = await listAntrean({ diubahSejak, cursor, limit: PER_HALAMAN }, signal);
    semua.push(...halaman.items);
    cursor = halaman.cursor ?? undefined;
  } while (cursor);
  return semua;
}

export function usePapanAntrean({ lihatLoket, lihatPos }: { lihatLoket: boolean; lihatPos: boolean }) {
  const [papan, setPapan] = useState<Papan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const berjalan = useRef<AbortController | null>(null);
  const diubahTerakhir = useRef<string | null>(null);
  const penuhPada = useRef(0);

  const muat = useCallback(
    async (cara: Cara) => {
      berjalan.current?.abort();
      const kontrol = new AbortController();
      const { signal } = kontrol;
      berjalan.current = kontrol;
      setMemuat(true);
      const basi = Date.now() - penuhPada.current > JEDA_PENUH_MS;
      const sejak = cara === "penuh" || basi ? null : diubahTerakhir.current;
      try {
        const [baru, sesi, pos] = await Promise.all([
          muatHalaman(sejak ? mulaiMuat(sejak) : undefined, signal),
          lihatLoket ? listSesiLoket(signal) : [],
          lihatPos && sejak === null ? listPos(signal) : null,
        ]);
        if (signal.aborted) return;
        if (sejak === null) penuhPada.current = Date.now();
        diubahTerakhir.current = perubahanTerakhir(baru, sejak);
        setPapan((lama) => {
          const antrean = lama?.antrean ?? new Map<string, AntreanDTO>();
          return {
            antrean: sejak === null ? gantiAntrean(antrean, baru) : gabungAntrean(antrean, baru),
            sesi,
            pos: pos ?? lama?.pos ?? [],
          };
        });
        setGalat(null);
      } catch (e) {
        if (!signal.aborted) setGalat(pesanGalat(e));
      } finally {
        if (berjalan.current === kontrol) {
          berjalan.current = null;
          setMemuat(false);
        }
      }
    },
    [lihatLoket, lihatPos],
  );

  useEffect(() => {
    const berkala = () => {
      if (document.visibilityState === "visible" && berjalan.current === null) void muat("perubahan");
    };
    const awal = window.setTimeout(() => void muat("penuh"), 0);
    const jeda = window.setInterval(berkala, JEDA_MS);
    document.addEventListener("visibilitychange", berkala);
    return () => {
      window.clearTimeout(awal);
      window.clearInterval(jeda);
      document.removeEventListener("visibilitychange", berkala);
      berjalan.current?.abort();
    };
  }, [muat]);

  const terima = useCallback((antrean: AntreanDTO) => {
    setPapan((lama) => (lama ? { ...lama, antrean: gabungAntrean(lama.antrean, [antrean]) } : lama));
  }, []);

  return { papan, galat, memuat, muat, terima };
}

export type PapanAntrean = ReturnType<typeof usePapanAntrean>;
