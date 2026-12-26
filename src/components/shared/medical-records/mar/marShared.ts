import { Ban, Check, PackageX, Pause, type LucideIcon } from "lucide-react";
import type { ResepRIItem } from "@/lib/data";
import type { MarObatDTO, MarStatus } from "@/lib/schemas/mar/mar";

export const STATUS_MAR: Record<MarStatus, { label: string; ikon: LucideIcon; cls: string }> = {
  Diberikan: { label: "Diberikan", ikon: Check, cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  Ditunda: { label: "Ditunda", ikon: Pause, cls: "bg-amber-50 text-amber-900 ring-amber-200" },
  Ditolak: { label: "Ditolak", ikon: Ban, cls: "bg-rose-50 text-rose-800 ring-rose-200" },
  TidakTersedia: { label: "Stok habis", ikon: PackageX, cls: "bg-slate-100 text-slate-700 ring-slate-200" },
};

const HAM = [
  "morfin", "heparin", "warfarin", "norepinefrin", "norepinephrine",
  "epinefrin", "dobutamin", "dobutamine", "isdn", "nitrogliserin",
  "kcl", "kalium klorid", "insulin", "oksitosin", "magnesium sulfat",
];

export const obatHam = (nama: string): boolean => HAM.some((kata) => nama.toLowerCase().includes(kata));

export const obatContoh = (item: ResepRIItem): MarObatDTO => ({
  id: item.id,
  namaObat: item.namaObat,
  dosis: item.dosis,
  rute: item.rute,
  signa: item.signa,
  kategori: item.kategori,
  aktif: item.aktif,
  dipesan: "",
  isHAM: obatHam(item.namaObat),
});

const tanggalUtc = (tanggal: string) => new Date(`${tanggal.slice(0, 10)}T00:00Z`);
const HARI = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const PENDEK = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

export const tulisHari = (tanggal: string): string => HARI.format(tanggalUtc(tanggal));
export const tulisTanggal = (tanggal: string): string => PENDEK.format(tanggalUtc(tanggal));
export const tulisWaktu = (waktu: string): string => `${tulisHari(waktu)} ${waktu.slice(11)}`;
