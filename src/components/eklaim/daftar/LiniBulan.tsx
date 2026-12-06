"use client";

// Lini bulan layanan: 7 bulan jendela ringkasan (lama → baru) sebagai tombol saringan (aria-pressed — ini
// saringan, bukan tablist). Tiap tombol: bulan · progres terkirim · jumlah kunjungan · status batas ajuan.
// • Penanda terpilih = cincin 2 px (bentuk, bukan warna saja) + outline transparan untuk forced-colors.
// • Bulan bermasalah disorot: rose (lewat batas / kedaluwarsa), amber (≤ 7 hari ke batas).
// • Wadah sempit (container query) → satu baris bergulir horizontal dengan snap; lebar → kisi 7 kolom.
//   Bulan terpilih digulir ke tampilan dengan `container: "nearest"` (hanya kotak gulir ini, bukan halaman).
// • Progres = <progress> bawaan (aria-hidden: tombol sudah menyebut angkanya), pseudo-elemen -webkit-/-moz-
//   di aturan terpisah.

import { useEffect, useRef } from "react";
import type { PeriodeBulanDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, labelBulan } from "../shared/klaimLabel";
import { TEKS_NADA, bulanPendek, komposisi, statusPeriode } from "./periodeTampil";

const LATAR_NADA: Partial<Record<string, string>> = {
  rose: "bg-rose-50/70 ring-rose-200 hover:bg-rose-50",
  amber: "bg-amber-50/70 ring-amber-200 hover:bg-amber-50",
};

export default function LiniBulan({
  bulan,
  nilai,
  hariIni,
  bulanAjuan,
  onPilih,
}: {
  /** Bulan jendela, lama → baru. */
  bulan: readonly PeriodeBulanDTO[];
  nilai: string;
  hariIni: string;
  bulanAjuan: string;
  onPilih: (v: string) => void;
}) {
  const daftarRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const ol = daftarRef.current;
    // Hanya saat lini benar-benar bergulir (wadah sempit) — tampilan kisi tidak perlu digulir.
    if (!ol || ol.scrollWidth <= ol.clientWidth) return;
    const el = ol.querySelector<HTMLElement>('[aria-pressed="true"]');
    el?.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" } as ScrollIntoViewOptions);
  }, [nilai]);

  return (
    <div className="@container">
      <ol
        ref={daftarRef}
        aria-label="Bulan layanan, 7 bulan terakhir"
        className={cn(
          "relative -mx-1 flex snap-x snap-proximity scroll-px-1 gap-2 overflow-x-auto px-1 pt-0.5 pb-1.5",
          "[scrollbar-width:thin] @3xl:mx-0 @3xl:grid @3xl:grid-cols-7 @3xl:overflow-visible @3xl:px-0 @3xl:pb-0.5",
        )}
      >
        {bulan.map((b) => {
          const k = komposisi(b);
          const st = statusPeriode(b, k, hariIni);
          const { bulan: bln, tahun } = bulanPendek(b.bulan);
          const ajuan = b.bulan === bulanAjuan;
          return (
            <li key={b.bulan} className="w-32 flex-none snap-start @3xl:w-auto">
              <button
                type="button"
                aria-pressed={b.bulan === nilai}
                onClick={() => onPilih(b.bulan)}
                className={cn(
                  "flex h-full w-full flex-col gap-1.5 rounded-xl bg-white px-2.5 py-2 text-left outline outline-transparent",
                  "ring-1 ring-slate-200/80 transition-[box-shadow,background-color] hover:bg-slate-50 hover:ring-slate-300",
                  "focus-visible:ring-2 focus-visible:ring-teal-600",
                  LATAR_NADA[st.nada],
                  "aria-pressed:bg-teal-50/60 aria-pressed:ring-2 aria-pressed:ring-teal-600",
                )}
              >
                <span className="sr-only">
                  {labelBulan(b.bulan)}
                  {ajuan && ", periode ajuan"}:{" "}
                </span>
                <span aria-hidden="true" className="flex items-center gap-1 text-xs">
                  <span className="font-semibold text-foreground">{bln}</span>
                  <span className="text-muted-foreground tabular-nums">{tahun}</span>
                  {ajuan && (
                    <span className="ml-auto rounded bg-teal-100 px-1 text-[10px] font-medium text-teal-800">Ajuan</span>
                  )}
                </span>
                <progress
                  aria-hidden="true"
                  value={k.seg.terkirim}
                  max={Math.max(k.total, 1)}
                  className={cn(
                    "h-1 w-full appearance-none overflow-clip rounded-full border-0 bg-slate-200/80",
                    "[&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-emerald-600",
                    "[&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-emerald-600",
                  )}
                />
                <span className="flex items-baseline justify-between gap-1.5 text-[11px]">
                  <span className="font-semibold text-foreground tabular-nums">
                    {angka(k.total)}
                    <span className="sr-only">
                      {" "}
                      kunjungan, {angka(k.seg.terkirim)} terkirim.
                    </span>
                  </span>
                  <span className={cn("truncate tabular-nums", TEKS_NADA[st.nada] ?? "text-muted-foreground")}>{st.label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
