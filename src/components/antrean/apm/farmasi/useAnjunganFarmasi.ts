import { useReducer } from "react";
import { ambilNomorFarmasi, cariPasienFarmasi } from "@/lib/api/antrean/anjunganFarmasi";
import type { CariPasienFarmasiInput } from "@/lib/schemas/antrean/anjunganFarmasi";
import { usePermintaan } from "../usePermintaan";
import { AWAL, reducer, type AksiFarmasi } from "./stateFarmasi";

export function useAnjunganFarmasi() {
  const [s, terapkan] = useReducer(reducer, AWAL);
  const { kirim, minta } = usePermintaan<AksiFarmasi>(terapkan);

  const ambil = (kodebooking: string) =>
    minta(async (signal) => ({ type: "terbit", tiket: await ambilNomorFarmasi(kodebooking, signal) }));

  const cari = (input: CariPasienFarmasiInput) =>
    minta(async (signal) => ({ type: "pilih", kunjungan: await cariPasienFarmasi(input, signal) }));

  return { s, kirim, ambil, cari };
}

export type AnjunganFarmasi = ReturnType<typeof useAnjunganFarmasi>;
