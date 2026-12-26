import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { listObatTersedia } from "@/lib/api/master/obatTersedia";
import { adalahUuid } from "@/lib/core/uuid";
import { OBAT_CATALOG, obatTersediaToCatalog, type ObatCatalog } from "./resepShared";

const BELUM_ADA: ObatCatalog[] = [];

export function useKatalogObat(kunjunganId: string) {
  const nyata = adalahUuid(kunjunganId);
  const ambil = useCallback(async (signal: AbortSignal) => (await listObatTersedia({}, signal)).map(obatTersediaToCatalog), []);
  const { data, galat, muat } = useMuat(ambil);
  const tersedia = data ?? BELUM_ADA;
  const contoh = !nyata && tersedia.length === 0;
  return { katalog: contoh ? OBAT_CATALOG : tersedia, contoh, adaData: !!data, galat: nyata ? galat : null, muat };
}
