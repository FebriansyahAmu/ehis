"use client";

// Pemilih bulan layanan: Popover berisi navigasi tahun + kisi 12 bulan (3 × 4). Bulan sesudah bulan berjalan
// tidak bisa dipilih (belum ada layanan). Bulan dalam jendela ringkasan diberi titik status (rose lewat batas /
// amber mendesak / emerald tuntas …) + teks status untuk pembaca layar — bukan warna saja.
// Keyboard: fokus awal di bulan terpilih; panah kiri/kanan ±1 bulan, atas/bawah ±3 (baris kisi), Home/End.
// Komponen shadcn: Popover · Button.

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DOT, type BadgeTone } from "@/components/bpjs/shared/badge";
import { bulanDari, isBulan } from "@/lib/eklaim/periode";
import { cn } from "@/lib/ui/utils";
import { TAHUN_MUNDUR, namaBulan } from "./periodeTampil";

const NAMA_PENDEK = Array.from({ length: 12 }, (_, i) => namaBulan(i + 1).slice(0, 3));

export interface TandaBulan {
  nada: BadgeTone;
  label: string;
}

export default function PilihBulan({
  nilai,
  hariIni,
  bulanAjuan,
  tanda,
  onPilih,
  children,
}: {
  /** "YYYY-MM" atau "semua". */
  nilai: string;
  hariIni: string;
  bulanAjuan: string;
  tanda: ReadonlyMap<string, TandaBulan>;
  onPilih: (v: string) => void;
  /** Tombol pemicu (asChild). */
  children: ReactNode;
}) {
  const bulanIni = bulanDari(hariIni);
  const tahunIni = Number(bulanIni.slice(0, 4));
  const acuan = isBulan(nilai) ? nilai : bulanAjuan;
  const [buka, setBuka] = useState(false);
  const [tahun, setTahun] = useState(() => Number(acuan.slice(0, 4)));
  const kisiRef = useRef<HTMLDivElement>(null);

  const pilih = (v: string) => {
    onPilih(v);
    setBuka(false);
  };

  const fokusBulan = (m: number) => kisiRef.current?.querySelector<HTMLButtonElement>(`[data-bulan="${m}"]`)?.focus();

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const m = Number((e.target as HTMLElement).dataset.bulan);
    if (!m) return;
    const geser: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
    let tujuan: number | null = null;
    if (e.key in geser) tujuan = m + geser[e.key];
    else if (e.key === "Home") tujuan = 1;
    else if (e.key === "End") tujuan = tahun === tahunIni ? Number(bulanIni.slice(5)) : 12;
    if (tujuan === null) return;
    e.preventDefault();
    const batasAtas = tahun === tahunIni ? Number(bulanIni.slice(5)) : 12;
    fokusBulan(Math.min(Math.max(tujuan, 1), batasAtas));
  };

  return (
    <Popover
      open={buka}
      onOpenChange={(o) => {
        setBuka(o);
        if (o) setTahun(Number(acuan.slice(0, 4)));
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        data-accent="teal"
        align="start"
        className="w-72 gap-3 p-3"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          fokusBulan(Number(acuan.slice(5)));
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setTahun((t) => t - 1)}
            disabled={tahun <= tahunIni - TAHUN_MUNDUR}
            aria-label={`Tahun ${tahun - 1}`}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <p className="text-sm font-semibold tabular-nums" aria-live="polite">
            {tahun}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setTahun((t) => t + 1)}
            disabled={tahun >= tahunIni}
            aria-label={`Tahun ${tahun + 1}`}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>

        <div ref={kisiRef} role="group" aria-label={`Bulan layanan ${tahun}`} onKeyDown={onKey} className="grid grid-cols-3 gap-1">
          {NAMA_PENDEK.map((nama, i) => {
            const m = i + 1;
            const ym = `${tahun}-${String(m).padStart(2, "0")}`;
            const nanti = ym > bulanIni;
            const terpilih = ym === nilai;
            const t = tanda.get(ym);
            return (
              <button
                key={ym}
                type="button"
                data-bulan={m}
                disabled={nanti}
                aria-pressed={terpilih}
                aria-current={ym === bulanIni ? "date" : undefined}
                onClick={() => pilih(ym)}
                className={cn(
                  "relative flex h-9 flex-col items-center justify-center rounded-lg text-xs font-medium text-slate-700 outline-none transition-colors",
                  "hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent",
                  "aria-pressed:bg-teal-700 aria-pressed:text-white aria-pressed:hover:bg-teal-800",
                  // Bentuk penanda bulan berjalan (bukan warna saja): garis bawah dari border.
                  ym === bulanIni && "after:absolute after:inset-x-4 after:bottom-1 after:border-b-2 after:border-current",
                )}
              >
                <span aria-hidden="true">{nama}</span>
                <span className="sr-only">
                  {namaBulan(m)} {tahun}
                  {ym === bulanIni && ", bulan berjalan"}
                  {ym === bulanAjuan && ", periode ajuan"}
                  {t && `, ${t.label}`}
                </span>
                {t && (
                  <span
                    aria-hidden="true"
                    className={cn("absolute top-1 right-1.5 size-1.5 rounded-full ring-1 ring-white", DOT[t.nada])}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2">
          <Button type="button" variant="ghost" size="xs" onClick={() => pilih(bulanAjuan)} className="text-teal-800">
            Periode ajuan
          </Button>
          <Button type="button" variant="ghost" size="xs" onClick={() => pilih("semua")} aria-pressed={nilai === "semua"} className="aria-pressed:bg-slate-100">
            <Layers aria-hidden="true" />
            Semua bulan
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
