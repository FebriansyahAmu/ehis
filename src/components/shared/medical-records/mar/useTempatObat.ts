import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { listTempatMar } from "@/lib/api/mar/mar";
import { adalahUuid } from "@/lib/core/uuid";
import { makeSimpananPerangkat, uraikanJson, useSimpananPerangkat } from "@/lib/ui/simpananPerangkat";

type TempatTerakhir = Record<string, string>;

const BAWAAN: TempatTerakhir = {};

const simpanan = makeSimpananPerangkat<TempatTerakhir>("ehis.mar.tempat", (mentah) =>
  Object.fromEntries(Object.entries(uraikanJson(mentah)).filter((isi): isi is [string, string] => typeof isi[1] === "string")));

export const ingatTempat = (sumber: string, tempatId: string): void => simpanan.ubah({ [sumber]: tempatId });

export function useTempatObat(kunjunganId: string, resepItemId: string, dipakai: boolean) {
  const perlu = dipakai && adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal) => (perlu ? listTempatMar(kunjunganId, resepItemId, signal) : []),
    [kunjunganId, resepItemId, perlu],
  );
  const { data, galat, memuat, muat } = useMuat(ambil);
  return { tempat: data ?? [], galat, memuat: perlu && memuat, muat, terakhir: useSimpananPerangkat(simpanan, BAWAAN) };
}
