import { useCallback, useEffect, useState } from "react";
import { useMuat } from "@/hooks/useMuat";
import { addMarEntry, getMar, type MarEntryDTO, type MarEntryInput, type MarObatDTO } from "@/lib/api/mar/mar";
import { ditolakServer, kirimSekali } from "@/lib/draf/kirimSekali";
import { kunciDosis, menitDari } from "@/lib/mar/jadwalMar";
import { toLocalInputValue } from "@/lib/time/localTime";
import { obatHam } from "./marShared";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DETAK_MS = 30_000;

interface DataMar {
  obat: MarObatDTO[];
  entri: MarEntryDTO[];
  selisihMenit: number;
}

const jamPerangkat = (saat: number, selisihMenit = 0): string =>
  toLocalInputValue(new Date(saat + selisihMenit * 60_000).toISOString());

function useSaat(): number {
  const [saat, setSaat] = useState(() => Date.now());
  useEffect(() => {
    const detak = window.setInterval(() => setSaat(Date.now()), DETAK_MS);
    return () => window.clearInterval(detak);
  }, []);
  return saat;
}

export function useMar(kunjunganId: string, contoh: MarObatDTO[]) {
  const nyata = UUID.test(kunjunganId);
  const ambil = useCallback(async (signal: AbortSignal): Promise<DataMar> => {
    const { items, entries, kini } = await getMar(kunjunganId, signal);
    return {
      obat: items.map((o) => ({ ...o, isHAM: o.isHAM || obatHam(o.namaObat) })),
      entri: entries,
      selisihMenit: menitDari(kini) - menitDari(jamPerangkat(Date.now())),
    };
  }, [kunjunganId]);
  const [awal] = useState<DataMar>(() => ({ obat: contoh, entri: [], selisihMenit: 0 }));
  const ambilContoh = useCallback(async (_: AbortSignal, lama: DataMar | null) => lama ?? awal, [awal]);
  const { data, terkini, galat, memuat, muat, ganti } = useMuat<DataMar>(nyata ? ambil : ambilContoh, nyata ? null : awal);
  const saat = useSaat();

  async function kirim(isian: MarEntryInput): Promise<MarEntryDTO> {
    try {
      return await kirimSekali(`mar:${kunjunganId}`, isian, (isi, id) => addMarEntry(kunjunganId, isi, id));
    } catch (e) {
      if (ditolakServer(e)) void muat();
      throw e;
    }
  }

  async function catat(isian: MarEntryInput): Promise<void> {
    const entri = nyata ? await kirim(isian) : { ...isian, id: kunciDosis(isian) };
    const lama = terkini.current;
    if (!lama) return;
    const kunci = kunciDosis(entri);
    const memutus = ganti({ ...lama, entri: [...lama.entri.filter((e) => kunciDosis(e) !== kunci), entri] });
    if (memutus) void muat();
  }

  return { data, galat, memuat, muat, catat, kini: jamPerangkat(saat, data?.selisihMenit) };
}
