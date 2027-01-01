import { useMemo } from "react";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { halamanObservasi, koreksiObservasi, recordObservasi } from "@/lib/api/observation";
import type { DaftarHalaman, SumberHalaman } from "@/lib/daftar/halaman";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { emitRecordChange, useRecordVersion } from "@/lib/realtime/recordBus";
import type { KoreksiObservasiInput, ObservationDTO, ObservationInput } from "@/lib/schemas/observation";
import { useRingkasVital } from "./useRingkasVital";

const INGATAN_RIWAYAT = makeIngatan<DaftarHalaman<ObservationDTO>>({ maks: 8 });
const PER_HALAMAN = 20;

const sumberRiwayat = (kunjunganId: string): SumberHalaman<ObservationDTO> => ({
  kunci: kunjunganId,
  sebutan: "tanda vital",
  perHalaman: PER_HALAMAN,
  ambil: (halaman, signal) => halamanObservasi(kunjunganId, halaman, signal),
  idDari: ({ id }) => id,
});

const berubah = (kunjunganId: string) => emitRecordChange(kunjunganId, "observation");

export async function catatTandaVital(kunjunganId: string, isi: ObservationInput, jamIsian: string | null = null): Promise<ObservationDTO> {
  const pembeda = { ...isi, waktuObservasi: isi.waktuObservasi ?? jamIsian };
  const tersimpan = await kirimSekali(`ttv:${kunjunganId}`, isi, (input, id) => recordObservasi(kunjunganId, input, id), pembeda);
  berubah(kunjunganId);
  return tersimpan;
}

export async function koreksiTandaVital(kunjunganId: string, observasiId: string, isi: KoreksiObservasiInput): Promise<ObservationDTO> {
  try {
    return await kirimSekali(`koreksi-ttv:${observasiId}`, isi, (input, id) => koreksiObservasi(kunjunganId, observasiId, input, id));
  } finally {
    berubah(kunjunganId);
  }
}

export function useTandaVital(kunjunganId: string) {
  const ringkasan = useRingkasVital(kunjunganId);
  const sumber = useMemo(() => sumberRiwayat(kunjunganId), [kunjunganId]);
  const riwayat = useDaftarHalaman(INGATAN_RIWAYAT, kunjunganId, sumber);
  useSaatBerubah(useRecordVersion(kunjunganId, "observation"), riwayat.muat);
  return { ringkasan, riwayat };
}
