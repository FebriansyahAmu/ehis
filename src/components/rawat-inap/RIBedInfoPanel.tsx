"use client";

// Panel "Tempat tidur" landing RI — selalu tampil. Bilah komposisi seluruh bangsal (terisi ·
// dipesan · tersedia · nonaktif) + ubin per kelas (hanya kelas yang punya bed, urut prioritas).
// Klik ubin kelas → peta tempat tidur pra-saring kelas itu; tombol kanan atas → peta penuh.
// Komponen shadcn: Card · Button. Data: master bed × alokasi aktif (read-only).

import { useMemo } from "react";
import { BedDouble, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import type { RIKelas } from "@/lib/data";
import {
  type BedItem, BED_STATE_TONE, RI_KELAS_CFG, RI_KELAS_ORDER, countBeds, komposisi,
} from "./riLandingShared";
import { KelasChip, KomposisiBar } from "./riUi";

export function RIBedInfoPanel({
  items, jumlahBangsal, onBukaPeta,
}: {
  items: BedItem[];
  jumlahBangsal: number;
  onBukaPeta: (kelas: RIKelas | "Semua") => void;
}) {
  const total = useMemo(() => countBeds(items), [items]);

  const perKelas = useMemo(() => {
    const map = new Map<RIKelas, BedItem[]>();
    for (const it of items) {
      const arr = map.get(it.kelas) ?? [];
      arr.push(it);
      map.set(it.kelas, arr);
    }
    return RI_KELAS_ORDER.filter((k) => map.has(k)).map((k) => ({ kelas: k, counts: countBeds(map.get(k)!) }));
  }, [items]);

  return (
    <section aria-labelledby="panel-bed-ri" className="@container rounded-xl bg-white shadow-xs">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <BedDouble className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 id="panel-bed-ri" className="text-sm font-semibold text-slate-900">Tempat tidur</h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {total.total} tempat tidur di {jumlahBangsal} bangsal · <span className="font-medium text-emerald-700">{total.available} tersedia</span>
          </p>
        </div>
        <Button size="xs" onClick={() => onBukaPeta("Semua")}>
          <LayoutGrid aria-hidden="true" />
          Peta tempat tidur
        </Button>
      </header>

      {perKelas.length === 0 ? (
        <p className="px-4 pb-4 text-xs text-muted-foreground">Belum ada tempat tidur rawat inap di master Unit &amp; Ruangan.</p>
      ) : (
        <>
          <div className="px-4">
            <KomposisiBar counts={total} />
            <ul aria-label="Keterangan warna" className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {komposisi(total).map((s) => (
                <li key={s.state} className="flex items-center gap-1.5 text-[11px] text-slate-600">
                  <span aria-hidden="true" className={cn("size-2 rounded-sm", BED_STATE_TONE[s.state].bar)} />
                  {BED_STATE_TONE[s.state].label}
                  <span className="font-medium tabular-nums text-slate-900">{s.n}</span>
                </li>
              ))}
            </ul>
          </div>

          <ul className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-b-xl border-t border-slate-100 bg-slate-100 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-7">
            {perKelas.map(({ kelas, counts }) => {
              const terisi = counts.occupied + counts.reserved;
              return (
                <li key={kelas} className="bg-white">
                  <button
                    type="button"
                    onClick={() => onBukaPeta(kelas)}
                    className="flex h-full w-full flex-col gap-2 px-3.5 py-3 text-left transition-colors outline-none hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-inset"
                  >
                    <span className="flex items-center gap-2">
                      <KelasChip kelas={kelas} ikon />
                      <span className="truncate text-xs font-semibold text-slate-800">{RI_KELAS_CFG[kelas].label}</span>
                      <span className="sr-only">— buka peta</span>
                    </span>
                    <span className="flex items-baseline gap-1">
                      <span className={cn("text-lg leading-none font-semibold tabular-nums", counts.available === 0 ? "text-slate-400" : "text-slate-900")}>
                        {counts.available}
                      </span>
                      <span className="text-[11px] text-muted-foreground">tersedia</span>
                    </span>
                    <KomposisiBar counts={counts} tebal="h-1.5" />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {terisi}/{counts.active} terisi{counts.reserved > 0 && <> · <span className="text-amber-700">{counts.reserved} dipesan</span></>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
