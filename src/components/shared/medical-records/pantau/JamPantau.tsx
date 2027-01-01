import { useState } from "react";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { CairanJam } from "./cairan/CairanJam";
import { RincianUkur } from "./RincianUkur";
import type { IsiLembar } from "./TabelPantau";

const sebutIsi = (pengukuran: number, cairan: number): string =>
  [pengukuran > 0 && `${pengukuran} pengukuran`, cairan > 0 && `${cairan} catatan cairan`].filter(Boolean).join(", ") || "belum ada catatan";

export function JamPantau({ kunjunganId, jam: perJam, acuan, cairan, aksi, onBatalkanCairan }: IsiLembar) {
  const [pilihan, setPilihan] = useState<string | null>(null);
  const jam = perJam.map((satu, i) => ({ ...satu, cairan: cairan.jam[i] }));
  const terisi = ({ baris, cairan: { entri } }: (typeof jam)[number]) => baris.length > 0 || entri.length > 0;
  const terpilih = jam.find(({ mulaiAt }) => mulaiAt === pilihan) ?? jam.findLast(terisi) ?? jam[0];
  if (!terpilih) return null;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Pilih jam" className="grid grid-cols-6 gap-1 @md:grid-cols-8 @xl:grid-cols-12">
        {jam.map((satu) => {
          const { mulaiAt, baris } = satu;
          const aktif = mulaiAt === terpilih.mulaiAt;
          const label = jamLokal(mulaiAt);
          return (
            <button
              key={mulaiAt}
              type="button"
              aria-pressed={aktif}
              aria-label={`Jam ${label}, ${sebutIsi(baris.length, satu.cairan.entri.length)}`}
              onClick={() => setPilihan(mulaiAt)}
              className={cn(
                "flex h-9 flex-col items-center justify-center rounded-md text-[11px] tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                aktif ? "bg-emerald-600 font-semibold text-white" : terisi(satu) ? "bg-emerald-50 font-medium text-emerald-900 hover:bg-emerald-100" : "bg-slate-50 text-slate-600 hover:bg-slate-100",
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
      <CairanJam jam={terpilih.cairan} onBatalkan={onBatalkanCairan} />
    </div>
  );
}
