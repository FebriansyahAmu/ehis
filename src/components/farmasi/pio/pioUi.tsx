"use client";

// Primitif UI PIO bersama (PIOPane · detail · form): hook store reaktif, lencana kategori/status/urgensi,
// chip waktu respons vs target, pilihan radio bergaya chip, dan kartu pertanyaan (stretched button).

import { useSyncExternalStore, type ReactNode } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Clock, User } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import {
  KATEGORI_CFG, STATUS_PIO_CFG, TARGET_RESPONS_MENIT, fmtDurasi, getPIOSnapshot, menitRespons, subscribePIO,
  type LogPIO, type StatusPIO,
} from "./pioShared";

/** Daftar log PIO (reaktif) — lencana tab & panel ikut berubah saat pertanyaan dicatat/dijawab. */
export function usePIOLogs(): readonly LogPIO[] {
  return useSyncExternalStore(subscribePIO, getPIOSnapshot, getPIOSnapshot);
}

export const STATUS_LABEL: Record<StatusPIO, string> = {
  Pending: "Menunggu jawaban",
  Terjawab: "Terjawab",
  Dirujuk: "Dirujuk",
};

const lencana = "inline-flex items-center gap-1 rounded-md px-1.5 py-px text-[10px] font-medium ring-1 ring-inset";

export function KategoriBadge({ k }: { k: LogPIO["kategori"] }) {
  return (
    <span className={cn(lencana, "bg-white text-slate-700 ring-slate-200")}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", KATEGORI_CFG[k].dot)} />
      {k}
    </span>
  );
}

export function StatusBadge({ s }: { s: StatusPIO }) {
  return <span className={cn(lencana, STATUS_PIO_CFG[s].badge.replace(/ring-1 /, ""))}>{STATUS_LABEL[s]}</span>;
}

export function UrgentBadge() {
  return <span className="inline-flex rounded-md bg-rose-600 px-1.5 py-px text-[10px] font-semibold text-white">Urgent</span>;
}

/** Waktu menunggu (belum terjawab) atau waktu respons, diwarnai terhadap target urgensi. */
export function ChipRespons({ l, now }: { l: LogPIO; now: number }) {
  const menit = menitRespons(l, now);
  const target = TARGET_RESPONS_MENIT[l.urgensi];
  const menunggu = l.status === "Pending";
  const lewat = menit > target;
  const nada = menunggu
    ? lewat ? "bg-rose-50 text-rose-700 ring-rose-200" : menit >= target * 0.8 ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-sky-50 text-sky-700 ring-sky-200"
    : lewat ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (!menunggu && l.waktuResponsMenit === undefined) return null;
  return (
    <span title={`Target ${fmtDurasi(target)}`} className={cn(lencana, "tabular-nums", nada)}>
      <Clock aria-hidden="true" className="size-3" />
      {menunggu ? `menunggu ${fmtDurasi(menit)}` : `dijawab ${fmtDurasi(menit)}`}
      <span className="sr-only">{lewat ? ", melewati target" : ", dalam target"} {fmtDurasi(target)}</span>
    </span>
  );
}

/** Pilihan radio bergaya chip (Radix Item), aksen emerald. */
export function Chip({ value, children }: { value: string; children: ReactNode }) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      className={cn(
        SENTUH,
        "inline-flex h-7 items-center gap-1 rounded-md bg-white px-2.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 ring-inset transition-colors",
        "hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
        "data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-600",
      )}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}

export function fmtTanggalJam(l: LogPIO): string {
  const [y, m, d] = l.tanggal.split("-").map(Number);
  return `${new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "numeric", month: "short" })} · ${l.jam}`;
}

export function KartuPIO({ l, now, aktif, onBuka }: { l: LogPIO; now: number; aktif: boolean; onBuka: (id: string) => void }) {
  const menunggu = l.status === "Pending";
  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-2 rounded-xl bg-white p-3 shadow-xs ring-1 ring-inset transition-colors",
        aktif ? "ring-2 ring-emerald-500/70" : menunggu && l.urgensi === "Urgent" ? "ring-rose-200 hover:ring-rose-300" : "ring-slate-200 hover:ring-slate-300",
      )}
    >
      <span className="flex flex-wrap items-center gap-1">
        {l.urgensi === "Urgent" && <UrgentBadge />}
        <KategoriBadge k={l.kategori} />
        <StatusBadge s={l.status} />
        <span className="ml-auto"><ChipRespons l={l} now={now} /></span>
      </span>
      <h4 className="text-[13px] leading-snug font-medium text-slate-900">
        <button
          type="button"
          onClick={() => onBuka(l.id)}
          className="line-clamp-2 text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {l.pertanyaan}
        </button>
      </h4>
      <p className="mt-auto flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        <User aria-hidden="true" className="size-3 shrink-0" />
        <span className="truncate">
          <span className="font-medium text-slate-700">{l.namaPenanya}</span> · {l.sumber}{l.unitAsal && <> · {l.unitAsal}</>}
        </span>
        <span className="ml-auto shrink-0 tabular-nums">{fmtTanggalJam(l)}</span>
      </p>
    </article>
  );
}
