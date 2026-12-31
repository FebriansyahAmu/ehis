import { tambahBaru, type IsianOrder } from "@/components/shared/medical-records/order/isianOrder";
import type { ResepOrderBody, ResepOrderDTO } from "@/lib/api/resep/resep";
import { uuidBaru } from "@/lib/core/uuid";
import type { KategoriObat } from "@/lib/data";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { resepBerlaku } from "@/lib/resep/henti";
import { KONDISI_KLINIS_DEFAULT, type KondisiKlinis, type ObatCatalog } from "./resepShared";

export interface IsianObat {
  namaObat: string;
  kodeObat: string;
  dosis: string;
  dosisSekali?: string;
  signa: string;
  jumlah: number;
  rute: string;
  aturanPakai: string;
  keterangan?: string;
  kategori: KategoriObat;
  isHAM?: boolean;
  durasiHari?: number;
}

export interface BarisResep extends IsianObat {
  id: string;
  asalId?: string;
}

export interface IsianResep extends IsianOrder<BarisResep> {
  obat: IsianObat;
  depo: string | null;
  kondisi: KondisiKlinis;
}

export const DRAF_RESEP = jenisDraf<IsianBerdasar<IsianResep>>("resep", "Resep");

export const resepKosong = (obat: IsianObat): IsianResep => ({ items: [], catatan: "", obat, depo: null, kondisi: KONDISI_KLINIS_DEFAULT });

export const obatDipilih = ({ nama, kode, dosis, satuan, kategori, isHAM = false }: ObatCatalog): Partial<IsianObat> => ({
  namaObat: nama, kodeObat: kode, dosis: `${dosis} ${satuan}`, kategori, isHAM,
});

export const barisResep = (obat: IsianObat, asalId?: string): BarisResep => ({
  id: uuidBaru(),
  asalId,
  namaObat: obat.namaObat,
  kodeObat: obat.kodeObat,
  dosis: obat.dosis,
  dosisSekali: obat.dosisSekali,
  signa: obat.signa,
  jumlah: obat.jumlah,
  rute: obat.rute,
  aturanPakai: obat.aturanPakai,
  keterangan: obat.keterangan,
  kategori: obat.kategori,
  isHAM: obat.isHAM,
  durasiHari: obat.durasiHari,
});

export const kunciObat = ({ kodeObat, namaObat }: { kodeObat?: string | null; namaObat: string }): string => kodeObat || namaObat;

export const obatDiresepkan = (resep: readonly ResepOrderDTO[]): ReadonlySet<string> =>
  new Set(resep.filter(({ status }) => resepBerlaku(status)).flatMap(({ items }) => items.map(kunciObat)));

export const salinanOrder = (order: ResepOrderDTO): BarisResep[] =>
  order.items.filter((it) => !it.henti).map((it) =>
    barisResep({
      ...it,
      dosis: it.dosis ?? "",
      dosisSekali: it.dosisSekali ?? "",
      signa: it.signa ?? "",
      rute: it.rute ?? "",
      aturanPakai: it.aturanPakai ?? "",
      keterangan: it.keterangan ?? "",
      kategori: it.kategori as KategoriObat,
    }, it.id),
  );

const OBAT_BELUM_DIPILIH: IsianObat = { namaObat: "", kodeObat: "", dosis: "", signa: "", jumlah: 1, rute: "", aturanPakai: "", kategori: "Reguler" };

export function sisipkanObat(isi: IsianBerdasar<IsianResep> | null, baris: readonly BarisResep[]): IsianBerdasar<IsianResep> {
  const kosong = resepKosong(OBAT_BELUM_DIPILIH);
  const { dasar, isian } = isi ?? { dasar: kosong, isian: kosong };
  return { dasar, isian: { ...isian, items: tambahBaru(isian.items, baris, (b) => b.kodeObat) } };
}

export const sudahDisalin = (items: readonly BarisResep[]): Set<string> => new Set(items.flatMap((b) => b.asalId ?? []));

export const obatRisikoTinggi = (items: readonly BarisResep[]): BarisResep[] => items.filter((b) => b.isHAM);

export const bodyResep = (
  { items, catatan, kondisi }: IsianResep,
  tujuan: Pick<ResepOrderBody, "depoKode" | "penulisKontak">,
): ResepOrderBody => ({
  ...tujuan,
  catatan: catatan || undefined,
  kondisiGinjal: kondisi.ginjal,
  kondisiMenyusui: kondisi.menyusui,
  kondisiKehamilan: kondisi.kehamilan,
  prioritas: "Rutin",
  items: items.map((b) => ({
    kodeObat: b.kodeObat,
    namaObat: b.namaObat,
    dosis: b.dosis || undefined,
    dosisSekali: b.dosisSekali || undefined,
    signa: b.signa || undefined,
    jumlah: b.jumlah,
    rute: b.rute || undefined,
    aturanPakai: b.aturanPakai || undefined,
    kategori: b.kategori,
    durasiHari: b.durasiHari,
    keterangan: b.keterangan || undefined,
    isHAM: b.isHAM,
  })),
});
