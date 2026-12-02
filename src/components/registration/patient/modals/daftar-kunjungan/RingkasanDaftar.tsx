"use client";

// Ringkasan langsung (kolom kanan saat dialog lebar): tiap baris = label + nilai + penanda status
// (ikon + teks tersembunyi untuk pembaca layar — bukan warna saja). Baris milik langkah yang sudah
// dilewati bisa diklik untuk kembali ke langkah itu.

import { CircleAlert, CircleCheck, CircleDashed, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import type { LangkahDaftar } from "./config";
import type { BarisRingkas, StatusBaris } from "./validasiDaftar";

const STATUS: Record<StatusBaris, { Ikon: LucideIcon; ikon: string; sr: string }> = {
  ok: { Ikon: CircleCheck, ikon: "text-emerald-600", sr: "lengkap" },
  opsional: { Ikon: CircleDashed, ikon: "text-slate-400", sr: "opsional" },
  perlu: { Ikon: CircleAlert, ikon: "text-amber-600", sr: "perlu dilengkapi" },
};

export function RingkasanDaftar({
  baris, bisaKe, onKe,
}: {
  baris: BarisRingkas[];
  /** Langkah yang boleh dituju dari ringkasan (sudah dilewati / sedang aktif). */
  bisaKe: (l: LangkahDaftar) => boolean;
  onKe: (l: LangkahDaftar) => void;
}) {
  const perlu = baris.filter((r) => r.status === "perlu").length;
  return (
    <section aria-labelledby="ringkasan-daftar" className="flex flex-col gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200/70 ring-inset">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id="ringkasan-daftar" className="text-xs font-semibold text-slate-900">Ringkasan</h3>
        <span className={cn("text-[11px] tabular-nums", perlu ? "font-medium text-amber-800" : "text-emerald-800")}>
          {perlu ? `${perlu} perlu dilengkapi` : "Siap didaftarkan"}
        </span>
      </div>
      <ul className="flex flex-col">
        {baris.map((r) => {
          const s = STATUS[r.status];
          const isi = (
            <>
              <s.Ikon aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0", s.ikon)} />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-muted-foreground">{r.label}</span>
                <span className={cn("block text-xs wrap-break-word tabular-nums", r.status === "ok" ? "font-medium text-slate-900" : "text-slate-600")}>
                  {r.nilai}
                </span>
                <span className="sr-only"> — {s.sr}</span>
              </span>
            </>
          );
          return (
            <li key={r.label} className="border-b border-slate-100 last:border-0">
              {bisaKe(r.langkah) ? (
                <button
                  type="button"
                  onClick={() => onKe(r.langkah)}
                  className="flex w-full items-start gap-2 rounded-md px-1 py-1.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  {isi}
                </button>
              ) : (
                <div className="flex items-start gap-2 px-1 py-1.5">{isi}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
