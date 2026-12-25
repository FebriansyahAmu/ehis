import { Activity, Layers, Microscope, MonitorX, Radiation, Scan } from "lucide-react";
import type { RadCatalogTersediaDTO } from "@/lib/api/master/radCatalogTersedia";
import type { RadModalitas } from "@/lib/master/radCatalogMock";
import { cn } from "@/lib/utils";

export type ModalitasRad =
  | "X-Ray"
  | "CT Scan"
  | "MRI"
  | "USG"
  | "Fluoroskopi"
  | "Kedokteran Nuklir";

const MODALITAS_DISPLAY_MAP: Record<RadModalitas, ModalitasRad> = {
  XR:  "X-Ray",
  CT:  "CT Scan",
  MR:  "MRI",
  RF:  "Fluoroskopi",
  US:  "USG",
  MG:  "X-Ray",
  DXA: "X-Ray",
  NM:  "Kedokteran Nuklir",
};

export type StatusOrder = "Menunggu" | "Diterima" | "Diproses" | "Selesai" | "Dibatalkan";

export interface RadTest {
  id?: string;
  kode: string;
  nama: string;
  modalitas: ModalitasRad;
  modalitasFhir?: string;
  region?: string;
  waktuTunggu: string;
  persiapan?: string;
  harga?: number;
}

export interface OrderItem extends RadTest {
  id: string;
  radCatalogId?: string;
}

export interface HasilRad {
  modalitas: ModalitasRad;
  proyeksi?: string;
  temuan: string;
  kesan: string;
  radiolog: string;
  tanggalBaca: string;
}

export interface RiwayatOrder {
  id: string;
  noOrder: string;
  tanggal: string;
  jam: string;
  dokter: string;
  unit: string;
  status: StatusOrder;
  catatan?: string;
  items: OrderItem[];
  hasil?: HasilRad[];
}

export interface ActiveOrder {
  id: string;
  noOrder: string;
  tanggal: string;
  jam: string;
  dokter: string;
  status: StatusOrder;
  catatan?: string;
  items: OrderItem[];
}

export const TARIF_PENJAMIN_KODE = "UMUM";

export function tarifTierForUnit(unit: string): string {
  const u = unit.toLowerCase();
  if (u.includes("igd") || u.includes("gawat")) return "IGD";
  if (u.includes("icu")) return "ICU";
  if (u.includes("inap")) return "RAWAT_INAP:Kelas_3";
  return "IGD";
}

const RP = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const fmtRp = (n: number) => RP.format(n);

export function dtoToRadTest(d: RadCatalogTersediaDTO): RadTest {
  return {
    id: d.id,
    kode: d.kode,
    nama: d.nama,
    modalitas: MODALITAS_DISPLAY_MAP[d.modalitas],
    modalitasFhir: d.modalitas,
    region: d.region,
    waktuTunggu: d.waktuTunggu ?? "—",
    persiapan: d.persiapan ?? undefined,
    harga: d.harga ?? undefined,
  };
}

export function dbModalitasToDisplay(fhir: string): ModalitasRad {
  return MODALITAS_DISPLAY_MAP[fhir as RadModalitas] ?? "X-Ray";
}

export const PAKET_DEFS: { label: string; codes: string[] }[] = [
  { label: "Trauma Survey",  codes: ["RAD-0001", "RAD-0003", "RAD-0004", "RAD-0005"] },
  { label: "Thorax + Kepala", codes: ["RAD-0001", "RAD-0004"] },
  { label: "Abdomen Akut",   codes: ["RAD-0003", "RAD-0011"] },
  { label: "Stroke Protocol", codes: ["RAD-0010", "RAD-0016"] },
  { label: "PE Protocol",    codes: ["RAD-0008", "RAD-0001"] },
  { label: "Skrining Mammae", codes: ["RAD-0018", "RAD-0013"] },
];

export const MODALITAS_ICON: Record<ModalitasRad, IconComponent> = {
  "X-Ray":             Radiation,
  "CT Scan":           Scan,
  "MRI":               Layers,
  "USG":               Activity,
  "Fluoroskopi":       MonitorX,
  "Kedokteran Nuklir": Microscope,
};

export const MODALITAS_COLOR: Record<ModalitasRad, { bg: string; text: string; ring: string; icon: string }> = {
  "X-Ray":             { bg: "bg-sky-50",     text: "text-sky-700",     ring: "ring-sky-200",     icon: "text-sky-500"     },
  "CT Scan":           { bg: "bg-indigo-50",  text: "text-indigo-700",  ring: "ring-indigo-200",  icon: "text-indigo-500"  },
  "MRI":               { bg: "bg-violet-50",  text: "text-violet-700",  ring: "ring-violet-200",  icon: "text-violet-500"  },
  "USG":               { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200", icon: "text-emerald-500" },
  "Fluoroskopi":       { bg: "bg-amber-50",   text: "text-amber-700",   ring: "ring-amber-200",   icon: "text-amber-500"   },
  "Kedokteran Nuklir": { bg: "bg-rose-50",    text: "text-rose-700",    ring: "ring-rose-200",    icon: "text-rose-500"    },
};

export const STATUS_ORDER_BADGE: Record<StatusOrder, string> = {
  Menunggu:   "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  Diterima:   "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  Diproses:   "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  Selesai:    "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Dibatalkan: "bg-rose-50 text-rose-500 ring-1 ring-rose-200",
};

export function ModalitasChip({ modalitas }: { modalitas: ModalitasRad }) {
  const color = MODALITAS_COLOR[modalitas];
  const Icon  = MODALITAS_ICON[modalitas];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ring-1", color.bg, color.text, color.ring)}>
      <Icon size={9} />
      {modalitas}
    </span>
  );
}
