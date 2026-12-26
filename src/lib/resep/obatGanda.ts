import { resepBerlaku } from "./henti";

export const PILIHAN_GANDA = ["Ganti", "Keduanya"] as const;
export type PilihanGanda = (typeof PILIHAN_GANDA)[number];

interface ItemResep {
  id: string;
  kodeObat: string;
  dihentikanAt: Date | null;
}

interface OrderResep<T extends ItemResep> {
  id: string;
  status: string;
  isObatPulang: boolean;
  items: readonly T[];
}

export function obatMasihBerjalan<T extends ItemResep, O extends OrderResep<T>>(
  resep: readonly (O & OrderResep<T>)[], kodeBaru: readonly string[],
): { order: O; item: T }[] {
  const dicari = new Set(kodeBaru.filter(Boolean));
  return resep
    .filter((order) => !order.isObatPulang && resepBerlaku(order.status))
    .flatMap((order) => order.items.filter((item) => !item.dihentikanAt && dicari.has(item.kodeObat)).map((item) => ({ order, item })));
}

export const belumDipilih = <T extends { item: { id: string } }>(
  berjalan: readonly T[], pilihan: readonly { itemId: string }[],
): T[] => berjalan.filter(({ item }) => !pilihan.some((p) => p.itemId === item.id));
