import { useFormOrder } from "@/components/shared/medical-records/order/useFormOrder";
import { toast } from "@/lib/ui/toastStore";
import { barisResep, DRAF_RESEP, obatDipilih, resepKosong, sudahDisalin, type BarisResep, type IsianObat } from "./isianResep";
import type { ObatCatalog } from "./resepShared";

export function useFormResep(kunjunganId: string, obatKosong: IsianObat) {
  const kosong = resepKosong(obatKosong);
  const order = useFormOrder(DRAF_RESEP, kunjunganId, kosong, ({ depo, kondisi }) => ({ ...kosong, depo, kondisi }));
  const { obat, items } = order.isian;

  const isiObat = (ubahan: Partial<IsianObat>) => order.atur((kini) => ({ ...kini, obat: { ...kini.obat, ...ubahan } }));
  const tambahBaris = (...baris: BarisResep[]) => order.aturBaris((lama) => [...lama, ...baris]);

  function siapDikirim(): boolean {
    if (!obat.namaObat) return true;
    toast.warning(`${obat.namaObat} belum masuk daftar`, "Tambahkan dulu ke resep, atau batalkan pilihannya.");
    return false;
  }

  return {
    ...order,
    siapDikirim,
    disalin: sudahDisalin(items),
    isiObat,
    tambahBaris,
    pilihObat: (dipilih: ObatCatalog) => isiObat(obatDipilih(dipilih)),
    lepasObat: () => order.ubah({ obat: obatKosong }),
    tambahObat: () => order.ubah({ obat: obatKosong, items: [...items, barisResep(obat)] }),
    ubahBaris: (baris: BarisResep) => order.aturBaris((lama) => lama.map((b) => (b.id === baris.id ? baris : b))),
    hapusBaris: (id: string) => order.aturBaris((lama) => lama.filter((b) => b.id !== id)),
  };
}
