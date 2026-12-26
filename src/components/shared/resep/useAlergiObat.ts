import { useCallback, useMemo } from "react";
import { useMuat } from "@/hooks/useMuat";
import { mergeAlergiRefs, type AlergiObatRef } from "@/lib/alergi/cocokAlergi";
import { getAlergiPasien } from "@/lib/api/alergi/alergiPasien";
import { adalahUuid } from "@/lib/core/uuid";
import type { EfekSampingObatDTO } from "@/lib/schemas/farmasi/klinis";
import { getAlergiObatRefs } from "./resepShared";

interface RiwayatObat {
  alergi: AlergiObatRef[];
  efekSamping: EfekSampingObatDTO[];
}

const BUKAN_OBAT = new Set(["Makanan", "Lainnya"]);
const BELUM_ADA: RiwayatObat = { alergi: [], efekSamping: [] };

async function riwayatObatPasien(kunjunganId: string, signal: AbortSignal): Promise<RiwayatObat> {
  const { daftar, efekSamping } = await getAlergiPasien(kunjunganId, signal);
  const alergi = daftar
    .filter(({ kategori }) => !BUKAN_OBAT.has(kategori))
    .map(({ severity, ...a }) => ({ ...a, severity: (severity || undefined) as AlergiObatRef["severity"] }));
  return { alergi, efekSamping };
}

export function useAlergiObat({ kunjunganId, noRM, catatan }: { kunjunganId: string; noRM: string; catatan?: string }) {
  const nyata = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal) => (nyata ? riwayatObatPasien(kunjunganId, signal) : { ...BELUM_ADA, alergi: getAlergiObatRefs(noRM, catatan) }),
    [nyata, kunjunganId, noRM, catatan],
  );
  const { data, galat, muat } = useMuat(ambil);
  const { alergi, efekSamping } = data ?? BELUM_ADA;
  const daftar = useMemo(() => mergeAlergiRefs(alergi), [alergi]);
  return { daftar, efekSamping, adaData: data !== null, galat, muat };
}
