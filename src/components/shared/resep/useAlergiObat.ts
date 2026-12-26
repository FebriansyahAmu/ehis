import { useCallback, useMemo } from "react";
import { useMuat } from "@/hooks/useMuat";
import { mergeAlergiRefs, type AlergiObatRef } from "@/lib/alergi/cocokAlergi";
import { getAlergiPasien } from "@/lib/api/alergi/alergiPasien";
import { adalahUuid } from "@/lib/core/uuid";
import { getAlergiObatRefs } from "./resepShared";

const BUKAN_OBAT = new Set(["Makanan", "Lainnya"]);

async function alergiObatPasien(kunjunganId: string, signal: AbortSignal): Promise<AlergiObatRef[]> {
  const { daftar } = await getAlergiPasien(kunjunganId, signal);
  return daftar
    .filter(({ kategori }) => !BUKAN_OBAT.has(kategori))
    .map(({ allergen, reactions, severity }) => ({ allergen, reactions, severity: (severity || undefined) as AlergiObatRef["severity"] }));
}

export function useAlergiObat({ kunjunganId, noRM, catatan }: { kunjunganId: string; noRM: string; catatan?: string }) {
  const nyata = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal) => (nyata ? alergiObatPasien(kunjunganId, signal) : getAlergiObatRefs(noRM, catatan)),
    [nyata, kunjunganId, noRM, catatan],
  );
  const { data, galat, muat } = useMuat(ambil);
  const daftar = useMemo(() => mergeAlergiRefs(data ?? []), [data]);
  return { daftar, galat, muat };
}
