import { useContext } from "react";
import { usePathname } from "next/navigation";
import { PemilikDraf } from "@/contexts/PemilikDraf";
import { listResep } from "@/lib/api/resep/resep";
import { kunciAlamat } from "@/lib/tab-kerja/aturanTab";
import { DRAF_RESEP, salinanOrder, sisipkanObat } from "./isianResep";

export function useSalinKeResep(kunjunganId: string): (itemId: string) => Promise<void> {
  const tab = kunciAlamat(usePathname());
  const pemilik = useContext(PemilikDraf);

  return async (itemId) => {
    const order = (await listResep(kunjunganId)).find(({ items }) => items.some(({ id }) => id === itemId));
    if (!order || !tab) return;
    const salinan = salinanOrder({ ...order, items: order.items.filter(({ id }) => id === itemId) });
    DRAF_RESEP.tulis(kunjunganId, { tab, pemilik }, sisipkanObat(DRAF_RESEP.baca(kunjunganId)?.isi ?? null, salinan));
  };
}
