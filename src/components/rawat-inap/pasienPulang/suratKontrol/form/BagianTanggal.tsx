"use client";

// Pilihan tanggal rencana kontrol: kartu pintasan H+3/7/14/30 sesudah pulang (radio native,
// menampilkan tanggal + hari) + "Tanggal lain" lewat kalender shadcn (PilihTanggal).
// Tanggal = "YYYY-MM-DD" kalender (tanpa zona).

import type { Ref } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { selisihHari, tambahHari } from "@/lib/sep/pulangSep";
import PilihTanggal from "../PilihTanggal";
import { Lencana, fmtTgl, fmtTglPendek, hariMinggu } from "../suratKontrolUi";

const PINTASAN = [3, 7, 14, 30];

export default function BagianTanggal({
  tanggal, onChange, tglPulang, minTgl, hariIni, invalid, describedBy, kalenderRef,
}: {
  tanggal: string;
  onChange: (t: string) => void;
  tglPulang: string;
  minTgl: string;
  hariIni: string;
  invalid: boolean;
  describedBy?: string;
  kalenderRef?: Ref<HTMLButtonElement>;
}) {
  const opsi = PINTASAN.map((n) => ({ n, t: tambahHari(tglPulang, n) }));
  const lain = !!tanggal && !opsi.some((o) => o.t === tanggal);
  const hPlus = tanggal ? selisihHari(tglPulang, tanggal) : null;

  return (
    <div className="grid gap-2.5">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {opsi.map((o) => {
          const mati = o.t < minTgl;
          const pilih = tanggal === o.t;
          const minggu = hariMinggu(o.t) === 0;
          return (
            <label key={o.n} className={cn(
              "relative flex cursor-pointer flex-col gap-0.5 rounded-lg border bg-white px-3 py-2 transition-[border-color,background-color,box-shadow,translate] duration-150",
              "has-focus-visible:ring-2 has-focus-visible:ring-emerald-300 motion-reduce:transition-none",
              pilih ? "border-emerald-500 bg-emerald-50 shadow-sm" : "border-slate-200 hover:-translate-y-px hover:border-emerald-300 hover:shadow-xs",
              mati && "cursor-not-allowed opacity-50 hover:translate-y-0 hover:border-slate-200 hover:shadow-none",
            )}>
              <input type="radio" name="sk-tanggal-opsi" className="sr-only" checked={pilih} disabled={mati}
                onChange={() => onChange(o.t)} aria-describedby={describedBy} />
              <span className="flex items-center justify-between text-[10px] font-semibold text-emerald-700 tabular-nums">
                H+{o.n}
                {pilih && <Check className="size-3.5" aria-hidden="true" />}
              </span>
              <span className="text-sm font-semibold text-slate-800 tabular-nums">
                {fmtTgl(o.t, { day: "numeric", month: "short", year: "numeric" })}
              </span>
              <span className={cn("flex items-center gap-1 text-[11px]", minggu ? "text-amber-700" : "text-slate-500")}>
                {minggu && <TriangleAlert className="size-3" aria-hidden="true" />}
                {fmtTgl(o.t, { weekday: "long" })}
                {mati && <span className="text-slate-400">· sudah lewat</span>}
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-slate-500">atau</span>
        <PilihTanggal
          id="sk-tanggal" value={lain ? tanggal : ""} onChange={onChange} min={minTgl} hariIni={hariIni}
          tanda={[{ tanggal: tglPulang, label: "Tanggal pulang" }]} placeholder="Pilih tanggal lain…"
          triggerRef={kalenderRef} invalid={invalid} describedBy={describedBy}
          className={cn("w-auto min-w-52", lain && "border-emerald-500 bg-emerald-50 text-emerald-900 hover:bg-emerald-50")}
        />
        <span className="text-[11px] text-slate-500">Paling cepat {fmtTglPendek(minTgl)}.</span>
      </div>

      {tanggal && (hPlus !== null && (hPlus > 30 || hariMinggu(tanggal) === 0)) && (
        <p className="flex flex-wrap gap-1.5 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
          {hariMinggu(tanggal) === 0 && <Lencana nada="waspada">Hari Minggu — pastikan poli buka</Lencana>}
          {hPlus > 30 && <Lencana nada="waspada">Lebih dari 30 hari sesudah pulang</Lencana>}
        </p>
      )}
    </div>
  );
}
