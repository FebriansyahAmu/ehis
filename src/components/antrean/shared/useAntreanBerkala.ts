import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import {
  gabungAntrean,
  gantiAntrean,
  mulaiMuat,
  perubahanTerakhir,
  type DaftarAntrean,
} from "@/lib/antrean/papan/papan";
import type { Ingatan } from "@/lib/ingatan/ingatan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";

const JEDA_MS = 10_000;
const JEDA_PENUH_MS = 10 * 60_000;
const KOSONG: DaftarAntrean = new Map();

export interface PermintaanMuat<L> {
  sejak?: string;
  lama: L | null;
  signal: AbortSignal;
}

export type AmbilAntrean<L> = (permintaan: PermintaanMuat<L>) => Promise<{ antrean: AntreanDTO[]; lain: L }>;

export type IsiAntrean<L> = L & { antrean: DaftarAntrean };
type Cara = "penuh" | "perubahan";

interface Bersumber<L, N> {
  sumber: AmbilAntrean<L>;
  nilai: N;
}

interface Posisi<L> {
  terakhir: string | null;
  penuhPada: number;
  lain: L;
}

interface Pilihan<L> {
  jedaMs?: number;
  ingatan?: Ingatan<IsiAntrean<L>>;
  kunci?: string;
}

const nilaiDari = <L, N>(tersimpan: Bersumber<L, N> | null, sumber: AmbilAntrean<L>): N | null =>
  tersimpan?.sumber === sumber ? tersimpan.nilai : null;

export function useAntreanBerkala<L extends object>(
  ambil: AmbilAntrean<L>,
  { jedaMs = JEDA_MS, ingatan, kunci = "" }: Pilihan<L> = {},
) {
  const diingat = useMemo(() => ingatan?.ambil(kunci) ?? null, [ingatan, kunci]);
  const [isi, setIsi] = useState<Bersumber<L, IsiAntrean<L>> | null>(null);
  const [galat, setGalat] = useState<Bersumber<L, string> | null>(null);
  const [memuat, setMemuat] = useState(true);
  const posisi = useRef<Bersumber<L, Posisi<L>> | null>(null);
  const berjalan = useRef<AbortController | null>(null);
  const aktif = useRef<AmbilAntrean<L> | null>(null);

  const muat = useCallback(
    async (cara: Cara) => {
      if (aktif.current !== ambil) return;
      berjalan.current?.abort();
      const kontrol = new AbortController();
      const { signal } = kontrol;
      berjalan.current = kontrol;
      setMemuat(true);
      const tadi = nilaiDari(posisi.current, ambil);
      const masihBaru = tadi !== null && Date.now() - tadi.penuhPada <= JEDA_PENUH_MS;
      const sejak = cara === "perubahan" && masihBaru ? tadi.terakhir : null;
      try {
        const baru = await ambil({ sejak: sejak ? mulaiMuat(sejak) : undefined, lama: tadi?.lain ?? null, signal });
        if (signal.aborted) return;
        posisi.current = {
          sumber: ambil,
          nilai: {
            terakhir: perubahanTerakhir(baru.antrean, sejak),
            penuhPada: tadi && sejak ? tadi.penuhPada : Date.now(),
            lain: baru.lain,
          },
        };
        const susun = sejak ? gabungAntrean : gantiAntrean;
        setIsi((lama) => ({
          sumber: ambil,
          nilai: {
            ...baru.lain,
            antrean: susun((nilaiDari(lama, ambil) ?? diingat)?.antrean ?? KOSONG, baru.antrean),
          },
        }));
        setGalat(null);
      } catch (e) {
        if (!signal.aborted) setGalat({ sumber: ambil, nilai: pesanGalat(e) });
      } finally {
        if (berjalan.current === kontrol) {
          berjalan.current = null;
          setMemuat(false);
        }
      }
    },
    [ambil, diingat],
  );

  useEffect(() => {
    aktif.current = ambil;
    const berkala = () => {
      if (document.visibilityState === "visible" && berjalan.current === null) void muat("perubahan");
    };
    const awal = window.setTimeout(() => void muat("penuh"), 0);
    const jeda = window.setInterval(berkala, jedaMs);
    document.addEventListener("visibilitychange", berkala);
    return () => {
      window.clearTimeout(awal);
      window.clearInterval(jeda);
      document.removeEventListener("visibilitychange", berkala);
      berjalan.current?.abort();
      aktif.current = null;
    };
  }, [ambil, muat, jedaMs]);

  const isiKini = nilaiDari(isi, ambil);

  useEffect(() => {
    if (isiKini) ingatan?.simpan(kunci, isiKini);
  }, [ingatan, kunci, isiKini]);

  const terima = useCallback(
    (antrean: AntreanDTO) =>
      setIsi((lama) => {
        const kini = nilaiDari(lama, ambil) ?? diingat;
        return kini
          ? { sumber: ambil, nilai: { ...kini, antrean: gabungAntrean(kini.antrean, [antrean]) } }
          : lama;
      }),
    [ambil, diingat],
  );

  return { isi: isiKini ?? diingat, galat: nilaiDari(galat, ambil), memuat, muat, terima };
}
