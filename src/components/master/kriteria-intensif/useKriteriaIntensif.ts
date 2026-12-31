import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import {
  berlakukanKriteria, buatDrafKriteria, hapusDrafKriteria, listKriteriaIntensif, simpanDrafKriteria,
} from "@/lib/api/master/kriteriaIntensif";
import { perluMuatUlang } from "@/lib/draf/kirimPasti";
import type { IsiKriteria } from "@/lib/intensif/kriteria/kriteria";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { AsalDraf, BerlakukanInput, KriteriaIntensifDTO, KriteriaJenisDTO } from "@/lib/schemas/master/kriteriaIntensif";

export type Pengesahan = Omit<BerlakukanInput, "expectedVersion">;

export function useKriteriaIntensif(awal: KriteriaJenisDTO[] | null) {
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => listKriteriaIntensif(signal), []), awal);

  async function lakukan(aksi: () => Promise<unknown>): Promise<void> {
    try {
      await aksi();
    } catch (e) {
      if (perluMuatUlang(e)) void muat();
      throw e;
    }
    await muat();
  }

  return {
    data,
    galat,
    muat,
    buatDraf: (jenis: JenisIntensif, dari: AsalDraf) => lakukan(() => buatDrafKriteria({ jenis, dari })),
    simpanDraf: ({ id, version }: KriteriaIntensifDTO, { masuk, keluar }: IsiKriteria) =>
      lakukan(() => simpanDrafKriteria(id, { masuk, keluar, expectedVersion: version })),
    hapusDraf: ({ id, version }: KriteriaIntensifDTO) => lakukan(() => hapusDrafKriteria(id, version)),
    berlakukan: ({ id, version }: KriteriaIntensifDTO, isi: Pengesahan) => lakukan(() => berlakukanKriteria(id, { ...isi, expectedVersion: version })),
  };
}

export type AksiKriteria = Omit<ReturnType<typeof useKriteriaIntensif>, "data" | "galat" | "muat">;
