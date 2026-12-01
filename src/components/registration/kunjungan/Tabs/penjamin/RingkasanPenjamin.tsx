"use client";

// Kolom samping tab Ubah Penjamin: "Saat ini → Akan menjadi" + daftar dampak penyimpanan.
// Sisi "Akan menjadi" disorot amber selama ada perubahan yang belum disimpan; tanpa perubahan →
// petunjuk singkat. Dampak = apa saja yang ikut berubah (tagihan, jaminan utama pasien, SEP).

import type { ReactNode } from "react";
import { ArrowDown, CircleDot } from "lucide-react";
import { Card } from "@/components/ui/card";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { cn } from "@/lib/ui/utils";
import { optOf, type PenjaminType } from "./penjaminConfig";

export interface SisiPenjamin {
  type: PenjaminType;
  label: string;
  /** Baris rincian (No. kartu, SEP, polis …). */
  rincian?: ReactNode;
}

function Sisi({ sisi, judul, sorot }: { sisi: SisiPenjamin; judul: string; sorot?: boolean }) {
  const opt = optOf(sisi.type);
  const Ikon = opt.icon;
  return (
    <div
      className={cn(
        "flex min-w-0 items-start gap-2.5 rounded-lg p-2.5 ring-1 ring-inset",
        sorot ? "bg-amber-50/70 ring-amber-300" : "bg-slate-50 ring-slate-200/70",
      )}
    >
      <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-md [&_svg]:size-4", opt.ikon)}>
        <Ikon />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[11px]", sorot ? "font-medium text-amber-900" : "text-muted-foreground")}>{judul}</p>
        <p className="text-sm font-semibold text-slate-900 wrap-break-word">{sisi.label}</p>
        {sisi.rincian && <div className="mt-1.5 flex flex-wrap gap-1">{sisi.rincian}</div>}
      </div>
    </div>
  );
}

/** Lencana rincian ringkas (angka memakai tabular-nums). */
export function Rincian({ children, nada = "slate" }: { children: ReactNode; nada?: "slate" | "emerald" | "amber" }) {
  return (
    <BadgeNada tone={nada} className="max-w-full font-normal tabular-nums">
      <span className="truncate">{children}</span>
    </BadgeNada>
  );
}

export function RingkasanPenjamin({
  current, next, dampak,
}: {
  current: SisiPenjamin;
  next: SisiPenjamin | null;
  dampak: readonly string[];
}) {
  return (
    <Card className={cn(KARTU, "gap-3 rounded-xl p-4 shadow-xs")}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Ringkasan</h3>
        {next && <BadgeNada tone="amber" titik>Belum disimpan</BadgeNada>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Sisi sisi={current} judul="Penjamin saat ini" />
        <ArrowDown aria-hidden="true" className={cn("mx-auto size-3.5", next ? "text-amber-600" : "text-slate-300")} />
        {next ? (
          <Sisi sisi={next} judul="Akan menjadi" sorot />
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            Belum ada perubahan. Pilih jenis penjamin lain, atau perbarui data penjamin yang sama.
          </p>
        )}
      </div>

      {dampak.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <h4 className="text-[11px] font-medium text-slate-600">Saat disimpan</h4>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {dampak.map((d) => (
              <li key={d} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-700">
                <CircleDot aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-slate-400" />
                {d}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
