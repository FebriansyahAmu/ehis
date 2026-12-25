import type { BmhpOrderBody, BmhpOrderDTO } from "@/lib/api/bmhpOrder/bmhpOrder";
import { uuidBaru } from "@/lib/core/uuid";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { IsianOrder } from "../order/isianOrder";
import type { BmhpCatalog, BmhpDraftItem } from "./bmhpOrderShared";

export interface IsianOrderBmhp extends IsianOrder<BmhpDraftItem> {
  depo: string | null;
  prioritas: "Rutin" | "Segera" | "CITO";
}

export const DRAF_ORDER_BMHP = jenisDraf<IsianBerdasar<IsianOrderBmhp>>("order-bmhp", "Order BMHP");

export const ORDER_BMHP_KOSONG: IsianOrderBmhp = { items: [], catatan: "", depo: null, prioritas: "Rutin" };

export const sesudahKirimBmhp = ({ depo }: IsianOrderBmhp): IsianOrderBmhp => ({ ...ORDER_BMHP_KOSONG, depo });

export function tambahBmhp(lama: readonly BmhpDraftItem[], b: BmhpCatalog): BmhpDraftItem[] {
  const sama = (it: BmhpDraftItem) => it.kode === b.kode && it.nama === b.nama;
  if (lama.some(sama)) return lama.map((it) => (sama(it) ? { ...it, jumlah: it.jumlah + 1 } : it));
  return [...lama, {
    id: uuidBaru(),
    bmhpId: b.id,
    kode: b.kode,
    nama: b.nama,
    satuan: b.satuan,
    kategori: b.kategori,
    jumlah: 1,
    keterangan: "",
    harga: b.harga,
  }];
}

export const salinOrderBmhp = (lama: readonly BmhpDraftItem[], order: BmhpOrderDTO): BmhpDraftItem[] => [
  ...lama,
  ...order.items.map((it) => ({
    id: uuidBaru(),
    bmhpId: it.bmhpId ?? undefined,
    kode: it.kode,
    nama: it.nama,
    satuan: it.satuan,
    kategori: it.kategori,
    jumlah: it.jumlah,
    keterangan: it.keterangan ?? "",
    harga: it.harga ?? undefined,
  })),
];

export const bodyOrderBmhp = (
  { items, catatan, prioritas }: IsianOrderBmhp,
  tujuan: Pick<BmhpOrderBody, "depoKode" | "depoNama" | "penulis" | "penulisKontak">,
): BmhpOrderBody => ({
  ...tujuan,
  catatan: catatan || undefined,
  prioritas,
  items: items.map(({ bmhpId, kode, nama, satuan, kategori, jumlah, keterangan, harga }) => ({
    bmhpId, kode, nama, satuan, kategori, jumlah, keterangan: keterangan || undefined, harga,
  })),
});
