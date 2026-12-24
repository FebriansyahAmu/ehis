import { useRef } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { ApiError } from "@/lib/api/client";

const BATAS_TUNGGU = 15_000;

export interface Galat {
  pesan: string;
  takDitemukan: boolean;
}

export type AksiPermintaan = { type: "mulai" } | { type: "gagal"; galat: Galat };

export const berkode = (e: unknown, kode: string): boolean => e instanceof ApiError && e.code === kode;

export const galatDari = (e: unknown): Galat => ({ pesan: pesanGalat(e), takDitemukan: berkode(e, "NOT_FOUND") });

export function usePermintaan<A>(terapkan: (aksi: A | AksiPermintaan) => void) {
  const berjalan = useRef(false);

  const kirim = (aksi: A) => {
    if (!berjalan.current) terapkan(aksi);
  };

  const minta = async (kerja: (signal: AbortSignal) => Promise<A>) => {
    if (berjalan.current) return;
    berjalan.current = true;
    terapkan({ type: "mulai" });
    const hasil = await kerja(AbortSignal.timeout(BATAS_TUNGGU)).catch(
      (e: unknown): AksiPermintaan => ({ type: "gagal", galat: galatDari(e) }),
    );
    berjalan.current = false;
    terapkan(hasil);
  };

  return { kirim, minta };
}
