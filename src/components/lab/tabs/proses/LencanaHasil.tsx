import { Siren } from "lucide-react";
import type { RingkasHasil } from "./prosesShared";

export function LencanaHasil({ ringkas }: { ringkas: RingkasHasil }) {
  const persen = ringkas.total ? (ringkas.terisi / ringkas.total) * 100 : 0;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 tabular-nums">
        <span aria-hidden="true" className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
          <span className="block h-full rounded-full bg-sky-500 transition-[width] motion-reduce:transition-none" style={{ width: `${persen}%` }} />
        </span>
        {ringkas.terisi}/{ringkas.total} terisi
      </span>
      {ringkas.abnormal > 0 && (
        <span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-900 ring-1 ring-amber-200 ring-inset">{ringkas.abnormal} abnormal</span>
      )}
      {ringkas.kritis > 0 && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">
          <Siren aria-hidden="true" className="size-3" />{ringkas.kritis} kritis
        </span>
      )}
    </div>
  );
}
