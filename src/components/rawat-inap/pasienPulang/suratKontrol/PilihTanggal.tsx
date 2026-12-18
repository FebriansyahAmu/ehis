"use client";

// Pemilih tanggal shadcn (Popover + Button) — pengganti <input type="date"> bawaan browser.
// Nilai = tanggal kalender "YYYY-MM-DD" (tanpa zona; aritmetika lewat UTC agar tak bergeser).
// Kisi = pola ARIA grid + roving tabindex: panah ±1/±7 hari, Home/End awal/akhir minggu,
// PageUp/PageDown bulan. Tanggal di luar batas min/max tetap bisa difokus tapi tak bisa dipilih.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/ui/utils";
import { tambahHari } from "@/lib/sep/pulangSep";
import { fmtTgl } from "./suratKontrolUi";

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const HARI_PANJANG = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

const pad = (n: number) => String(n).padStart(2, "0");
const ke = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const bagian = (ymd: string) => ymd.split("-").map(Number) as [number, number, number];
/** 0 = Senin … 6 = Minggu. */
const hariKe = (ymd: string) => { const [y, m, d] = bagian(ymd); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; };
const jumlahHari = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function geserBulan(ymd: string, n: number): string {
  const [y, m, d] = bagian(ymd);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const ty = t.getUTCFullYear(), tm = t.getUTCMonth() + 1;
  return ke(ty, tm, Math.min(d, jumlahHari(ty, tm)));
}

export interface TandaTanggal { tanggal: string; label: string }

export default function PilihTanggal({
  id, value, onChange, min, max, hariIni, tanda = [], placeholder = "Pilih tanggal", className,
  triggerRef, invalid, describedBy,
}: {
  id: string;
  value: string;
  onChange: (ymd: string) => void;
  min?: string;
  max?: string;
  /** "YYYY-MM-DD" hari ini (zona RS) — ditandai di kisi & titik awal bila belum ada nilai. */
  hariIni: string;
  /** Tanggal penting yang ditandai titik (mis. tanggal pulang). */
  tanda?: TandaTanggal[];
  placeholder?: string;
  className?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  invalid?: boolean;
  describedBy?: string;
}) {
  const judulId = useId();
  const [buka, setBuka] = useState(false);
  const awal = value || (min && min > hariIni ? min : hariIni);
  const [fokus, setFokus] = useState(awal);
  const kisiRef = useRef<HTMLTableElement>(null);
  const pindahFokus = useRef(false);

  const [vy, vm] = bagian(fokus);
  const luarBatas = (t: string) => (!!min && t < min) || (!!max && t > max);
  const tandaMap = useMemo(() => new Map(tanda.map((t) => [t.tanggal, t.label])), [tanda]);

  // Minggu-minggu bulan terlihat (Senin-awal), termasuk tanggal bulan tetangga.
  const minggu = useMemo(() => {
    const pertama = ke(vy, vm, 1);
    let t = tambahHari(pertama, -hariKe(pertama));
    const akhir = ke(vy, vm, jumlahHari(vy, vm));
    const rows: string[][] = [];
    while (t <= akhir) {
      const row: string[] = [];
      for (let i = 0; i < 7; i++) { row.push(t); t = tambahHari(t, 1); }
      rows.push(row);
    }
    return rows;
  }, [vy, vm]);

  useEffect(() => {
    if (!buka || !pindahFokus.current) return;
    pindahFokus.current = false;
    kisiRef.current?.querySelector<HTMLButtonElement>(`[data-tgl="${fokus}"]`)?.focus();
  }, [fokus, buka]);

  function bukaTutup(v: boolean) {
    if (v) setFokus(awal);
    setBuka(v);
  }

  function arahkan(t: string) { pindahFokus.current = true; setFokus(t); }

  function pilih(t: string) {
    if (luarBatas(t)) return;
    onChange(t);
    setBuka(false);
  }

  function tombol(e: KeyboardEvent<HTMLTableElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const peta: Record<string, () => string> = {
      ArrowLeft: () => tambahHari(fokus, -1),
      ArrowRight: () => tambahHari(fokus, 1),
      ArrowUp: () => tambahHari(fokus, -7),
      ArrowDown: () => tambahHari(fokus, 7),
      Home: () => tambahHari(fokus, -hariKe(fokus)),
      End: () => tambahHari(fokus, 6 - hariKe(fokus)),
      PageUp: () => geserBulan(fokus, e.shiftKey ? -12 : -1),
      PageDown: () => geserBulan(fokus, e.shiftKey ? 12 : 1),
    };
    const f = peta[e.key];
    if (!f) return;
    e.preventDefault();
    arahkan(f());
  }

  const judulBulan = new Date(Date.UTC(vy, vm - 1, 1)).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
  const bulanLaluHabis = !!min && ke(vy, vm, 1) <= min;
  const bulanDepanHabis = !!max && ke(vy, vm, jumlahHari(vy, vm)) >= max;

  return (
    <Popover open={buka} onOpenChange={bukaTutup}>
      <PopoverTrigger asChild>
        <Button
          ref={triggerRef} id={id} type="button" variant="outline" size="sm"
          aria-invalid={invalid || undefined} aria-describedby={describedBy}
          className={cn(
            "h-8 w-60 justify-start gap-2 px-2.5 text-xs font-normal aria-invalid:border-red-400 aria-invalid:ring-red-100",
            !value && "text-slate-500", className,
          )}
        >
          <CalendarDays className="size-3.5 text-emerald-600" aria-hidden="true" />
          <span className="truncate">{value ? fmtTgl(value) : placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start" className="w-auto p-3" data-accent="emerald"
        onOpenAutoFocus={(e) => { e.preventDefault(); arahkan(fokus); }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <Button type="button" size="icon-xs" variant="ghost" aria-label="Bulan sebelumnya"
            disabled={bulanLaluHabis} onClick={() => setFokus(geserBulan(fokus, -1))}>
            <ChevronLeft />
          </Button>
          <p id={judulId} aria-live="polite" className="text-xs font-semibold text-slate-800 capitalize">{judulBulan}</p>
          <Button type="button" size="icon-xs" variant="ghost" aria-label="Bulan berikutnya"
            disabled={bulanDepanHabis} onClick={() => setFokus(geserBulan(fokus, 1))}>
            <ChevronRight />
          </Button>
        </div>

        <table ref={kisiRef} role="grid" aria-labelledby={judulId} onKeyDown={tombol} className="border-separate border-spacing-0.5">
          <thead>
            <tr>
              {HARI.map((h, i) => (
                <th key={h} scope="col" abbr={HARI_PANJANG[i]}
                  className={cn("size-8 text-[10px] font-medium", i === 6 ? "text-red-600" : "text-slate-500")}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {minggu.map((row) => (
              <tr key={row[0]}>
                {row.map((t) => {
                  const [, tm, td] = bagian(t);
                  const luarBulan = tm !== vm;
                  const nonaktif = luarBatas(t);
                  const terpilih = t === value;
                  const kini = t === hariIni;
                  const label = tandaMap.get(t);
                  return (
                    <td key={t} role="gridcell" aria-selected={terpilih} className="p-0">
                      <button
                        type="button" data-tgl={t} tabIndex={t === fokus ? 0 : -1}
                        aria-disabled={nonaktif || undefined}
                        aria-label={`${fmtTgl(t)}${label ? ` — ${label}` : ""}${kini ? " — hari ini" : ""}`}
                        onClick={() => pilih(t)}
                        onFocus={() => { if (t !== fokus) setFokus(t); }}
                        className={cn(
                          "relative flex size-8 items-center justify-center rounded-md text-xs tabular-nums transition-colors",
                          "focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none",
                          terpilih ? "bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
                            : nonaktif ? "cursor-not-allowed text-slate-300 line-through decoration-slate-200"
                            : luarBulan ? "text-slate-400 hover:bg-slate-100"
                            : "text-slate-800 hover:bg-emerald-50",
                          kini && !terpilih && "ring-1 ring-emerald-400",
                        )}
                      >
                        {td}
                        {label && (
                          <span aria-hidden="true" className={cn(
                            "absolute bottom-0.5 size-1 rounded-full", terpilih ? "bg-white" : "bg-amber-500",
                          )} />
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
            <li className="flex items-center gap-1"><span aria-hidden="true" className="size-2.5 rounded-sm ring-1 ring-emerald-400" />Hari ini</li>
            {tanda.map((t) => (
              <li key={t.tanggal} className="flex items-center gap-1"><span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />{t.label}</li>
            ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
