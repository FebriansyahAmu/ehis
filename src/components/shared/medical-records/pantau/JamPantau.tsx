import { useState } from "react";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { RincianUkur } from "./RincianUkur";
import type { IsiLembar } from "./TabelPantau";

export function JamPantau({ kunjunganId, jam, acuan, aksi }: IsiLembar) {
  const [pilihan, setPilihan] = useState<string | null>(null);
  const terbaru = jam.findLast(({ baris }) => baris.length > 0) ?? jam[0];
  const terpilih = jam.find(({ mulaiAt }) => mulaiAt === pilihan) ?? terbaru;
  if (!terpilih) return null;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Pilih jam" className="grid grid-cols-6 gap-1 @md:grid-cols-8 @xl:grid-cols-12">
        {jam.map(({ mulaiAt, baris }) => {
          const aktif = mulaiAt === terpilih.mulaiAt;
          const label = jamLokal(mulaiAt);
          return (
            <button
              key={mulaiAt}
              type="button"
              aria-pressed={aktif}
              aria-label={`Jam ${label}, ${baris.length > 0 ? `${baris.length} pengukuran` : "belum ada pengukuran"}`}
              onClick={() => setPilihan(mulaiAt)}
              className={cn(
                "flex h-9 flex-col items-center justify-center rounded-md text-[11px] tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                aktif ? "bg-emerald-600 font-semibold text-white" : baris.length > 0 ? "bg-emerald-50 font-medium text-emerald-900 hover:bg-emerald-100" : "bg-slate-50 text-slate-600 hover:bg-slate-100",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {terpilih.baris.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-600">Belum ada pengukuran di jam {jamLokal(terpilih.mulaiAt)}.</p>}
      <ul className="divide-y divide-slate-100">
        {terpilih.baris.map((baris) => (
          <li key={baris.id} className="py-3 first:pt-0">
            <RincianUkur baris={baris} acuan={acuan} aksi={aksi} lain={baris.kunjunganId !== kunjunganId} />
          </li>
        ))}
      </ul>
    </div>
  );
}
