import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { bacaPenolakan, type AksesDitolak } from "@/lib/akses/penolakan";
import { ApiError } from "@/lib/api/client";
import { getKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { adalahUuid } from "@/lib/core/uuid";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { makeIngatan, type Ingatan } from "@/lib/ingatan/ingatan";
import { useRecordVersion } from "@/lib/realtime/recordBus";

export interface IsiRekamMedis<P> {
  patient: P;
  kunjungan: KunjunganDTO;
}

interface DataRekamMedis<P> {
  isi: IsiRekamMedis<P> | null;
  ditolak?: AksesDitolak;
}

type SusunPasien<P> = (kunjungan: KunjunganDTO, signal: AbortSignal) => Promise<P>;

export interface KunjunganTerhubung {
  kunjungan: KunjunganDTO;
  gantiKunjungan: (kunjungan: KunjunganDTO) => void;
  muat: () => Promise<void>;
}

export interface SumberRekamMedis<P> {
  unit: readonly string[];
  susun: SusunPasien<P>;
  ingatan: Ingatan<DataRekamMedis<P>>;
}

export const sumberRekamMedis = <P>(unit: readonly string[], susun: SusunPasien<P>): SumberRekamMedis<P> => ({
  unit,
  susun,
  ingatan: makeIngatan({ maks: 8 }),
});

async function ambilIsi<P>(
  { unit, susun }: SumberRekamMedis<P>,
  id: string,
  signal: AbortSignal,
): Promise<DataRekamMedis<P>> {
  if (!adalahUuid(id)) return { isi: null };
  try {
    const kunjungan = await getKunjungan(id, signal);
    return { isi: unit.includes(kunjungan.unit) ? { kunjungan, patient: await susun(kunjungan, signal) } : null };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { isi: null };
    const ditolak = e instanceof ApiError ? bacaPenolakan(e.details) : null;
    if (ditolak) return { isi: null, ditolak };
    throw e;
  }
}

export function useRekamMedis<P>(sumber: SumberRekamMedis<P>, id: string) {
  const ambil = useCallback(
    async (signal: AbortSignal, lama: DataRekamMedis<P> | null): Promise<DataRekamMedis<P>> => {
      const baru = await ambilIsi(sumber, id, signal);
      return lama && samaIsi(lama, baru) ? lama : baru;
    },
    [sumber, id],
  );
  const { terkini, ganti, muat, ...muatan } = useMuatIngat(sumber.ingatan, id, ambil);
  useSaatBerubah(useRecordVersion(id, "lokasi"), muat);

  const gantiKunjungan = useCallback(
    (kunjungan: KunjunganDTO) => {
      const lama = terkini.current?.isi;
      if (lama && ganti({ isi: { ...lama, kunjungan } })) void muat();
    },
    [terkini, ganti, muat],
  );

  return { ...muatan, muat, gantiKunjungan };
}

export type MuatanRekamMedis<P> = ReturnType<typeof useRekamMedis<P>>;
