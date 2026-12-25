import type { ReactNode } from "react";
import { Activity, Syringe, Wrench, Zap } from "lucide-react";
import type { TindakanTersediaDTO } from "@/lib/api/master/tindakanTersedia";
import type { TindakanKategoriDTO } from "@/lib/schemas/master/tindakan";
import type { TindakanMedisDTO } from "@/lib/schemas/tindakanMedis/tindakanMedis";

const RP = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const fmtRp = (n: number) => RP.format(n);

export interface TindakanContoh {
  id: string;
  kode: string;
  nama: string;
  jumlah: number;
  waktu: string;
  dilakukanOleh: string;
}

export interface TindakanTabPatient {
  kunjunganId: string;
  seed?: TindakanContoh[];
}

export type DisplayKat = "Diagnostik" | "Terapi" | "Prosedur";

const KAT_MAP: Record<TindakanKategoriDTO, DisplayKat> = {
  Konsultasi: "Diagnostik", Diagnostik: "Diagnostik", Pediatrik: "Diagnostik", Spesialistik: "Diagnostik",
  Resusitasi: "Terapi", Anestesi: "Terapi", Keperawatan: "Terapi",
  Tindakan_Medis: "Prosedur", Bedah_Minor: "Prosedur", Bedah_Mayor: "Prosedur", Bedah_Khusus: "Prosedur",
  Obstetri: "Prosedur", Prosedur_Bedah: "Prosedur", Prosedur_Non_Bedah: "Prosedur",
  Tindakan_Invasif: "Prosedur", Non_Kategori: "Prosedur",
};

export const KAT_ORDER: DisplayKat[] = ["Diagnostik", "Terapi", "Prosedur"];

interface KatCfg {
  icon: ReactNode;
  dot: string;
  text: string;
  bg: string;
  ring: string;
  border: string;
}

export const KAT_CFG: Record<DisplayKat, KatCfg> = {
  Diagnostik: { icon: <Activity size={11} />, dot: "bg-sky-500", text: "text-sky-700", bg: "bg-sky-50", ring: "ring-sky-200", border: "border-l-sky-400" },
  Terapi: { icon: <Syringe size={11} />, dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50", ring: "ring-emerald-200", border: "border-l-emerald-400" },
  Prosedur: { icon: <Wrench size={11} />, dot: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50", ring: "ring-amber-200", border: "border-l-amber-400" },
};

const KAT_DEFAULT: KatCfg = { icon: <Zap size={11} />, dot: "bg-slate-400", text: "text-slate-600", bg: "bg-slate-100", ring: "ring-slate-200", border: "border-l-slate-300" };
export const katCfg = (k?: DisplayKat): KatCfg => (k ? KAT_CFG[k] : KAT_DEFAULT);

export interface CatalogEntry {
  id: string;
  kode: string;
  nama: string;
  kategori: DisplayKat;
  masterKategori: TindakanKategoriDTO;
  kompleksitas: string | null;
  harga: number | null;
  searchText: string;
}

export interface LocalTindakan {
  id: string;
  tindakanId?: string;
  kode: string;
  nama: string;
  kategori?: DisplayKat;
  harga: number | null;
  jumlah: number;
  waktu: string;
  dilakukanOleh: string;
}

export const jamMenit = (saat: Date): string =>
  `${String(saat.getHours()).padStart(2, "0")}:${String(saat.getMinutes()).padStart(2, "0")}`;

export function toCatalogEntry(d: TindakanTersediaDTO): CatalogEntry {
  const kategori = KAT_MAP[d.kategori] ?? "Prosedur";
  return {
    id: d.id,
    kode: d.kode,
    nama: d.nama,
    kategori,
    masterKategori: d.kategori,
    kompleksitas: d.kompleksitas,
    harga: d.harga,
    searchText: `${d.nama} ${d.kode} ${kategori}`.toLowerCase(),
  };
}

export const dtoToLocal = (d: TindakanMedisDTO): LocalTindakan => ({
  id: d.id,
  tindakanId: d.tindakanId ?? undefined,
  kode: d.kode,
  nama: d.nama,
  kategori: KAT_MAP[d.kategori as TindakanKategoriDTO],
  harga: d.harga,
  jumlah: d.jumlah,
  waktu: jamMenit(new Date(d.dilakukanPada)),
  dilakukanOleh: d.pelaksana,
});

export const contohToLocal = (t: TindakanContoh): LocalTindakan => ({ ...t, harga: null });
