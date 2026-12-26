import { useMemo } from "react";
import { adalahUuid } from "@/lib/core/uuid";
import { OBAT_CATALOG, obatTersediaToCatalog } from "./resepShared";
import { useObatTersedia } from "./useObatTersedia";

export function useKatalogObat(kunjunganId: string) {
  const nyata = adalahUuid(kunjunganId);
  const { obat, adaData, galat, muat } = useObatTersedia();
  const tersedia = useMemo(() => (adaData ? obat.map(obatTersediaToCatalog) : null), [adaData, obat]);
  return { katalog: nyata || tersedia?.length ? tersedia : OBAT_CATALOG, adaData, galat: nyata ? galat : null, muat };
}
