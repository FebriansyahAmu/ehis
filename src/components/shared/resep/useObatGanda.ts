import { useState } from "react";
import { ApiError } from "@/lib/api/client";
import type { ObatGandaDTO, ResepOrderBody } from "@/lib/schemas/resep/resep";

export type PilihanObatGanda = NonNullable<ResepOrderBody["ganda"]>[number];

export interface ObatGanda {
  daftar: ObatGandaDTO[];
  dipilih: PilihanObatGanda[];
}

const daftarGanda = (e: unknown): ObatGandaDTO[] =>
  (e instanceof ApiError && e.status === 409 && (e.details as { ganda?: ObatGandaDTO[] } | null | undefined)?.ganda) || [];

export function useObatGanda() {
  const [ganda, setGanda] = useState<ObatGanda | null>(null);

  async function periksa<T>(kirim: Promise<T>, dipilih: PilihanObatGanda[]): Promise<T> {
    try {
      return await kirim;
    } catch (e) {
      const daftar = daftarGanda(e);
      if (daftar.length > 0) setGanda({ daftar, dipilih });
      throw e;
    }
  }

  return { ganda, periksa, tutup: () => setGanda(null) };
}
