"use client";

// Primitif tampilan tab Gizi & Nutrisi RI. Aksen modul = emerald (data-accent di pembungkus).
// Warna status klinis: emerald = cukup/aman · amber = perlu perhatian · red = buruk/berisiko ·
// sky = informasi netral. Tanpa ungu/violet/indigo.

import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "@/components/shared/medical-records/pemeriksaan/fisik/fisikUi";
import {
  BENTUK_BY_KEY, DIET_BY_KEY, nadaAsupan, RUTE_LABEL, type NadaAsupan,
} from "@/lib/gizi/katalogGizi";
import type { InstruksiDietDTO } from "@/lib/schemas/gizi/giziNutrisi";

export { SENTUH };
export { Segmen, Bagian, fmtWaktu, fmtHari, fmtJam } from "@/components/shared/medical-records/pemeriksaan/fisik/fisikUi";

export type Nada = "aman" | "waspada" | "bahaya" | "info" | "netral";
export const NADA_LENCANA: Record<Nada, string> = {
  aman: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  waspada: "bg-amber-50 text-amber-800 ring-amber-200",
  bahaya: "bg-red-50 text-red-800 ring-red-200",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
  netral: "bg-slate-100 text-slate-700 ring-slate-200",
};
export const NADA_TITIK: Record<Nada, string> = {
  aman: "bg-emerald-500", waspada: "bg-amber-500", bahaya: "bg-red-500", info: "bg-sky-500", netral: "bg-slate-400",
};

export function Lencana({ nada, children, titik = true, className }: { nada: Nada; children: ReactNode; titik?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-medium whitespace-nowrap ring-1", NADA_LENCANA[nada], className)}>
      {titik && <span aria-hidden="true" className={cn("size-1.5 rounded-full", NADA_TITIK[nada])} />}
      {children}
    </span>
  );
}

export const NADA_ASUPAN: Record<NadaAsupan, Nada> = { cukup: "aman", kurang: "waspada", buruk: "bahaya" };
export const LABEL_ASUPAN: Record<NadaAsupan, string> = { cukup: "Cukup", kurang: "Kurang", buruk: "Buruk" };
export const nadaPersen = (persen: number): Nada => NADA_ASUPAN[nadaAsupan(persen)];

/** Isi sel porsi (latar) — makin sedikit dihabiskan makin pekat peringatannya. */
export function kelasPorsi(persen: number): string {
  if (persen >= 100) return "bg-emerald-100 text-emerald-900 ring-emerald-300";
  if (persen >= 75) return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  if (persen >= 50) return "bg-amber-50 text-amber-900 ring-amber-200";
  if (persen >= 25) return "bg-red-50 text-red-800 ring-red-200";
  return "bg-red-100 text-red-900 ring-red-300";
}

/** Chip pilihan banyak (toggle) — terpilih = aksen emerald lembut. */
export function ChipPilih({ aktif, onClick, children, disabled }: { aktif: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        SENTUH,
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium ring-1 transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:opacity-50",
        aktif ? "bg-emerald-50 text-emerald-900 ring-emerald-300" : "bg-white text-slate-600 ring-slate-200 hover:text-slate-900 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}

/** Ubin ringkasan kecil (angka + label + keterangan). Bisa jadi tombol bila diberi onClick. */
export function Ubin({
  ikon: Ikon, label, nilai, ket, nada = "netral", onClick,
}: { ikon: IconComponent; label: string; nilai: ReactNode; ket?: ReactNode; nada?: Nada; onClick?: () => void }) {
  const isi = (
    <>
      <span className="flex items-center gap-1.5 text-xs text-slate-500">
        <span aria-hidden="true" className={cn("flex size-5 items-center justify-center rounded-md ring-1", NADA_LENCANA[nada])}>
          <Ikon className="size-3" />
        </span>
        {label}
      </span>
      <span className="mt-1.5 block truncate text-sm font-semibold text-slate-900 tabular-nums">{nilai}</span>
      {ket && <span className="mt-0.5 block truncate text-[11px] text-slate-500">{ket}</span>}
    </>
  );
  const kelas = "min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left shadow-xs";
  if (!onClick) return <div className={kelas}>{isi}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(kelas, "transition-colors outline-none hover:border-slate-300 hover:bg-slate-50/60 focus-visible:ring-2 focus-visible:ring-emerald-500/60")}
    >
      {isi}
    </button>
  );
}

/** Label jenis diet instruksi (gabungan katalog + "lainnya"). */
export function labelDiet(i: Pick<InstruksiDietDTO, "puasa" | "jenisDiet" | "jenisDietLain">): string {
  if (i.puasa) return "Puasa";
  const nama = i.jenisDiet.map((k) => DIET_BY_KEY[k]?.label ?? k);
  if (i.jenisDietLain) nama.push(i.jenisDietLain);
  return nama.length ? nama.join(" · ") : "Makanan biasa (tanpa diet khusus)";
}

export function labelBentuk(i: Pick<InstruksiDietDTO, "puasa" | "bentuk" | "rute">): string {
  if (i.puasa) return "—";
  if (i.rute === "enteral") return RUTE_LABEL.enteral;
  const b = i.bentuk ? BENTUK_BY_KEY[i.bentuk]?.label ?? i.bentuk : "—";
  return i.rute === "oral_enteral" ? `${b} + enteral` : b;
}

/** Baris definisi ringkas (dt/dd) untuk tampilan baca. */
export function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2 py-1 text-xs">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-800">{children}</dd>
    </div>
  );
}

export const fmtAngka = (n: number) => new Intl.NumberFormat("id-ID").format(n);
