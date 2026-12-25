import type { RadOrderBody, RadOrderDTO } from "@/lib/api/rad/radOrder";
import { uuidBaru } from "@/lib/core/uuid";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { tambahBaru, type IsianPemeriksaan } from "../order/isianOrder";
import { dbModalitasToDisplay, type OrderItem, type RadTest } from "./orderRadShared";

export type IsianOrderRad = IsianPemeriksaan<OrderItem>;

export const DRAF_ORDER_RAD = jenisDraf<IsianBerdasar<IsianOrderRad>>("order-rad", "Order Radiologi");

export const ORDER_RAD_KOSONG: IsianOrderRad = { items: [], catatan: "", prioritas: "Rutin" };

const barisTes = (tes: RadTest): OrderItem => ({
  id: uuidBaru(),
  radCatalogId: tes.id,
  kode: tes.kode,
  nama: tes.nama,
  modalitas: tes.modalitas,
  modalitasFhir: tes.modalitasFhir,
  region: tes.region,
  waktuTunggu: tes.waktuTunggu,
  persiapan: tes.persiapan,
});

const barisSalinan = (it: RadOrderDTO["items"][number]): OrderItem => ({
  id: uuidBaru(),
  radCatalogId: it.radCatalogId ?? undefined,
  kode: it.kode,
  nama: it.nama,
  modalitas: dbModalitasToDisplay(it.modalitas),
  modalitasFhir: it.modalitas,
  region: it.region,
  waktuTunggu: it.waktuTunggu ?? "—",
  persiapan: it.persiapan ?? undefined,
});

const tambah = (lama: readonly OrderItem[], baru: readonly OrderItem[]) => tambahBaru(lama, baru, (b) => b.kode);

export const tambahPemeriksaan = (lama: readonly OrderItem[], tes: readonly RadTest[]): OrderItem[] => tambah(lama, tes.map(barisTes));

export const salinOrderRad = (lama: readonly OrderItem[], order: RadOrderDTO): OrderItem[] => tambah(lama, order.items.map(barisSalinan));

export const bodyOrderRad = ({ items, catatan, prioritas }: IsianOrderRad): RadOrderBody => ({
  radNama: "Radiologi",
  catatan: catatan || undefined,
  prioritas: prioritas === "Cito" ? "CITO" : "Rutin",
  items: items.map((it) => ({
    radCatalogId: it.radCatalogId,
    kode: it.kode,
    nama: it.nama,
    modalitas: it.modalitasFhir ?? "",
    region: it.region ?? "",
    waktuTunggu: it.waktuTunggu || undefined,
    persiapan: it.persiapan || undefined,
  })),
});
