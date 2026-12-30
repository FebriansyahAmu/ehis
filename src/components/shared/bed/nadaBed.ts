import { Activity, Baby, BedDouble, Crown, Heart, HeartPulse, MonitorDot, ShieldAlert, Star, ToyBrick, Users, type LucideIcon } from "lucide-react";
import { KELAS_BANGSAL, KELAS_KHUSUS, LABEL_KELAS, type KelasRawat } from "@/lib/ruangan/jenisRuangan";
import type { KeadaanBed } from "@/lib/ruangan/okupansi";

interface NadaKeadaan {
  label: string;
  bar: string;
  text: string;
  surface: string;
}

export const NADA_BED: Record<KeadaanBed, NadaKeadaan> = {
  occupied: { label: "Terisi", bar: "bg-sky-500", text: "text-sky-700", surface: "bg-sky-50/70 ring-sky-200/80" },
  reserved: { label: "Dipesan", bar: "bg-amber-400", text: "text-amber-700", surface: "bg-amber-50/80 ring-amber-200/80" },
  available: { label: "Tersedia", bar: "bg-emerald-500", text: "text-emerald-700", surface: "bg-white ring-emerald-200" },
  inactive: { label: "Nonaktif", bar: "bg-slate-300", text: "text-slate-500", surface: "bg-slate-50 ring-0 outline-1 outline-dashed outline-slate-300" },
};

interface NadaKelas {
  label: string;
  icon: LucideIcon;
  tile: string;
  dot: string;
}

const INTENSIF = { tile: "bg-rose-100 text-rose-700", dot: "bg-rose-500" };

export const NADA_KELAS: Record<KelasRawat, NadaKelas> = {
  ICU: { label: LABEL_KELAS.ICU, icon: Activity, ...INTENSIF },
  ICCU: { label: LABEL_KELAS.ICCU, icon: Heart, ...INTENSIF },
  NICU: { label: LABEL_KELAS.NICU, icon: Baby, ...INTENSIF },
  PICU: { label: LABEL_KELAS.PICU, icon: ToyBrick, ...INTENSIF },
  Intensif_Lain: { label: LABEL_KELAS.Intensif_Lain, icon: MonitorDot, ...INTENSIF },
  HCU: { label: LABEL_KELAS.HCU, icon: HeartPulse, tile: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  Isolasi: { label: LABEL_KELAS.Isolasi, icon: ShieldAlert, tile: "bg-teal-100 text-teal-700", dot: "bg-teal-500" },
  VIP: { label: LABEL_KELAS.VIP, icon: Crown, tile: "bg-amber-100 text-amber-700", dot: "bg-amber-500" },
  Kelas_1: { label: LABEL_KELAS.Kelas_1, icon: Star, tile: "bg-sky-100 text-sky-700", dot: "bg-sky-500" },
  Kelas_2: { label: LABEL_KELAS.Kelas_2, icon: BedDouble, tile: "bg-cyan-100 text-cyan-700", dot: "bg-cyan-500" },
  Kelas_3: { label: LABEL_KELAS.Kelas_3, icon: Users, tile: "bg-slate-200 text-slate-700", dot: "bg-slate-500" },
};

export const URUTAN_KELAS: readonly KelasRawat[] = [...KELAS_KHUSUS, ...KELAS_BANGSAL];
