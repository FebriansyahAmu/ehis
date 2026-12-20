"use client";

// Kartu antrean farmasi (pasien rawat jalan sesudah poli selesai · Task 5). Antrean hanya MEMANGGIL;
// Disiapkan (Task 6) & Diserahkan (Task 7) mengikuti telaah & serah terima di Worklist resep.
// Komponen shadcn: Button · Badge.

import { BellRing, Clock, FlaskConical, PhoneCall, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";
import { fmtMenit } from "@/components/farmasi/landing/farmasiLanding";
import type { FarmasiQueueEntry, FarmasiQueueStatus } from "@/lib/farmasi/farmasiQueueStore";

export const ANTREAN_TAMPIL: Record<FarmasiQueueStatus, { label: string; badge: string; dot: string }> = {
  Menunggu_Farmasi: { label: "Menunggu", badge: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400" },
  Dipanggil: { label: "Dipanggil", badge: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  Disiapkan: { label: "Disiapkan", badge: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  Selesai: { label: "Diserahkan", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
};

const jam = (t?: number) => (t ? new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "—");

export default function FarmasiQueueCard({
  entry: e, now, onPanggil, onPanggilUlang,
}: {
  entry: FarmasiQueueEntry;
  now: number;
  onPanggil: (e: FarmasiQueueEntry) => void;
  onPanggilUlang: (e: FarmasiQueueEntry) => void;
}) {
  const t = ANTREAN_TAMPIL[e.status];
  const menunggu = e.status === "Menunggu_Farmasi" || e.status === "Dipanggil";
  const tunggu = menunggu && e.t5At ? Math.max(0, Math.floor((now - e.t5At) / 60_000)) : null;

  return (
    <article
      className={cn(
        "flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200",
        e.status === "Dipanggil" && "ring-amber-200",
        e.status === "Selesai" && "bg-slate-50/60",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-10 min-w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-emerald-50 px-1.5 text-emerald-900 ring-1 ring-emerald-200 ring-inset">
          <span className="text-[9px] leading-none font-medium text-emerald-700">No.</span>
          <span className="text-sm leading-tight font-semibold tabular-nums">{e.nomorAntrean}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-tight font-semibold text-slate-900">{e.nama}</h3>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground tabular-nums">
            {e.noRM ?? "—"} · {e.caraBayar}
          </p>
        </div>
        <Badge className={cn("h-5 gap-1.5 rounded-full px-2 text-[10px] font-semibold ring-1 ring-inset", t.badge)}>
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", t.dot, e.status === "Dipanggil" && "animate-pulse motion-reduce:animate-none")} />
          {t.label}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="rounded-md bg-sky-50 px-1.5 py-0.5 font-medium text-sky-800 ring-1 ring-sky-200 ring-inset">{e.poli}</span>
        {e.recalls > 0 && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200 ring-inset">
            <BellRing aria-hidden="true" className="size-3" />Dipanggil {e.recalls + 1}×
          </span>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
        <span className="flex min-w-0 flex-1 basis-32 items-center gap-1">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{e.dokter}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
          <Clock aria-hidden="true" className="size-3" />Selesai poli {jam(e.t5At)}
        </span>
        {tunggu !== null && (
          <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ring-1 ring-inset", tunggu >= 30 ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-slate-50 text-slate-600 ring-slate-200")}>
            menunggu {fmtMenit(tunggu)}
          </span>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
        {e.status === "Menunggu_Farmasi" && (
          <Button size="xs" onClick={() => onPanggil(e)}>
            <PhoneCall aria-hidden="true" />Panggil<span className="sr-only"> {e.nomorAntrean} {e.nama}</span>
          </Button>
        )}
        {e.status === "Dipanggil" && (
          <Button size="xs" variant="outline" onClick={() => onPanggilUlang(e)} className="bg-white text-amber-800">
            <BellRing aria-hidden="true" />Panggil ulang<span className="sr-only"> {e.nomorAntrean} {e.nama}</span>
          </Button>
        )}
        {e.status === "Disiapkan" && (
          <span className="mr-auto inline-flex items-center gap-1.5 text-[11px] text-sky-800">
            <FlaskConical aria-hidden="true" className="size-3.5" />Disiapkan sejak {jam(e.t6At)}
          </span>
        )}
        {e.status === "Selesai" && (
          <span className="mr-auto text-[11px] text-emerald-800 tabular-nums">Obat diserahkan {jam(e.t7At)}</span>
        )}
      </div>
    </article>
  );
}
