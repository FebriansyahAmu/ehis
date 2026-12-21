"use client";

// Satu langkah stepper vertikal (daftar berurut). Status: selesai (centang emerald) · aktif (nomor sky,
// kartu disorot) · terkunci (gembok, redup). Garis penghubung di kiri menandai kemajuan; status juga
// ditulis sebagai teks (bukan warna saja).

import type { ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";

export type StatusLangkah = "selesai" | "aktif" | "terkunci";

const LABEL: Record<StatusLangkah, string> = { selesai: "Selesai", aktif: "Sedang dikerjakan", terkunci: "Belum bisa dikerjakan" };

export function Langkah({
  no, judul, ket, status, terakhir, aksi, children,
}: {
  no: number;
  judul: string;
  ket?: ReactNode;
  status: StatusLangkah;
  terakhir?: boolean;
  /** Elemen di kanan judul (mis. lencana ringkasan). */
  aksi?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3" aria-current={status === "aktif" ? "step" : undefined}>
      {!terakhir && (
        <span
          aria-hidden="true"
          className={cn("absolute top-8 bottom-[-0.75rem] left-[0.8125rem] w-px", status === "selesai" ? "bg-emerald-300" : "bg-slate-200")}
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          "relative z-10 mt-2.5 flex size-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums ring-1 ring-inset",
          status === "selesai" && "bg-emerald-600 text-white ring-emerald-600",
          status === "aktif" && "bg-sky-600 text-white ring-sky-600 shadow-[0_0_0_4px] shadow-sky-100",
          status === "terkunci" && "bg-white text-slate-400 ring-slate-200",
        )}
      >
        {status === "selesai" ? <Check className="size-3.5" /> : status === "terkunci" ? <Lock className="size-3" /> : no}
      </span>

      <section
        aria-labelledby={`langkah-${no}`}
        className={cn(
          "min-w-0 rounded-xl bg-white shadow-xs ring-1 ring-slate-200",
          status === "aktif" && "ring-sky-200",
          status === "terkunci" && "bg-slate-50/70 shadow-none",
        )}
      >
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3.5 pt-3 pb-2.5">
          <div className="min-w-0 flex-1 basis-48">
            <h3 id={`langkah-${no}`} className={cn("text-[13px] font-semibold", status === "terkunci" ? "text-slate-500" : "text-slate-900")}>
              <span className="sr-only">Langkah {no}: </span>{judul}
              <span className="sr-only"> — {LABEL[status]}</span>
            </h3>
            {ket && <p className="mt-0.5 text-[11px] text-muted-foreground">{ket}</p>}
          </div>
          {aksi}
          {status === "selesai" && !aksi && (
            <Badge className="h-5 rounded-full bg-emerald-50 px-2 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200 ring-inset">Selesai</Badge>
          )}
        </header>
        {children && <div className="border-t border-slate-100">{children}</div>}
      </section>
    </li>
  );
}
