import type { LabOrderBody, LabOrderDTO } from "@/lib/api/lab/labOrder";
import { adalahUuid, uuidBaru } from "@/lib/core/uuid";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { tambahBaru, type IsianPemeriksaan } from "../order/isianOrder";
import { DEFAULT_WAKTU_TUNGGU, toKategoriLab, type LabTest, type OrderItem } from "./orderLabShared";

export type IsianOrderLab = IsianPemeriksaan<OrderItem>;

export const DRAF_ORDER_LAB = jenisDraf<IsianBerdasar<IsianOrderLab>>("order-lab", "Order Lab");

export const ORDER_LAB_KOSONG: IsianOrderLab = { items: [], catatan: "", prioritas: "Rutin" };

const barisTes = ({ id, kode, nama, kategori, waktuTunggu, harga }: LabTest): OrderItem => ({
  id: uuidBaru(), testId: id, kode, nama, kategori, waktuTunggu, harga,
});

const barisSalinan = (it: LabOrderDTO["items"][number]): OrderItem => {
  const kategori = toKategoriLab(it.kategori);
  return {
    id: uuidBaru(),
    testId: it.labTestId ?? undefined,
    kode: it.kodeTes,
    nama: it.namaTes,
    kategori,
    waktuTunggu: it.waktuTunggu || DEFAULT_WAKTU_TUNGGU[kategori] || "1 jam",
    harga: it.harga,
  };
};

const tambah = (lama: readonly OrderItem[], baru: readonly OrderItem[]) => tambahBaru(lama, baru, (b) => b.testId ?? b.kode);

export const tambahTes = (lama: readonly OrderItem[], tes: readonly LabTest[]): OrderItem[] => tambah(lama, tes.map(barisTes));

export const salinOrderLab = (isian: IsianOrderLab, order: LabOrderDTO): IsianOrderLab => ({
  items: tambah(isian.items, order.items.map(barisSalinan)),
  catatan: order.catatan || isian.catatan,
  prioritas: order.prioritas === "CITO" ? "Cito" : isian.prioritas,
});

export const bodyOrderLab = ({ items, catatan, prioritas }: IsianOrderLab): LabOrderBody => ({
  labNama: "Laboratorium",
  catatan: catatan || undefined,
  prioritas: prioritas === "Cito" ? "CITO" : "Rutin",
  items: items.map((i) => ({
    labTestId: i.testId && adalahUuid(i.testId) ? i.testId : undefined,
    kodeTes: i.kode,
    namaTes: i.nama,
    kategori: i.kategori,
    waktuTunggu: i.waktuTunggu,
    harga: i.harga ?? undefined,
  })),
});
