import { useCallback, useState } from "react";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { useSaat } from "@/hooks/useSaat";
import { addMarEntry, getMar, type MarEntryDTO, type MarEntryInput, type MarObatDTO } from "@/lib/api/mar/mar";
import { adalahUuid } from "@/lib/core/uuid";
import { ditolakServer, kirimSekali } from "@/lib/draf/kirimSekali";
import { kunciDosis, menitDari } from "@/lib/mar/jadwalMar";
import { toLocalInputValue } from "@/lib/time/localTime";

const SEGARKAN_MS = 60_000;

interface DataMar {
  obat: MarObatDTO[];
  entri: MarEntryDTO[];
  selisihMenit: number;
}

const jamPerangkat = (saat: number, selisihMenit = 0): string =>
  toLocalInputValue(new Date(saat + selisihMenit * 60_000).toISOString());

export function useMar(kunjunganId: string, contoh: MarObatDTO[]) {
  const nyata = adalahUuid(kunjunganId);
  const ambil = useCallback(async (signal: AbortSignal, _: DataMar | null, latar: boolean): Promise<DataMar> => {
    const { items, entries, kini } = await getMar(kunjunganId, signal, latar);
    return {
      obat: items,
      entri: entries,
      selisihMenit: menitDari(kini) - menitDari(jamPerangkat(Date.now())),
    };
  }, [kunjunganId]);
  const [awal] = useState<DataMar>(() => ({ obat: contoh, entri: [], selisihMenit: 0 }));
  const ambilContoh = useCallback(async (_: AbortSignal, lama: DataMar | null) => lama ?? awal, [awal]);
  const { data, terkini, galat, memuat, muat, segarkan, ganti } = useMuat<DataMar>(nyata ? ambil : ambilContoh, nyata ? null : awal);
  const saat = useSaat();
  useBerkala(segarkan, SEGARKAN_MS);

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
