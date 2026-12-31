import { komposisiBed, type HitunganBed } from "@/lib/ruangan/okupansi";
import { cn } from "@/lib/ui/utils";
import { NADA_BED } from "./nadaBed";

export function KomposisiBar({ hitungan, tebal = "h-2", className }: { hitungan: HitunganBed; tebal?: string; className?: string }) {
  const bagian = komposisiBed(hitungan);
  const ringkas = bagian.map(({ state, n }) => `${NADA_BED[state].label} ${n}`).join(", ");
  return (
    <span
      role="img"
      aria-label={hitungan.total === 0 ? "Belum ada tempat tidur" : `Komposisi ${hitungan.total} tempat tidur: ${ringkas}`}
      className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-slate-100", tebal, className)}
    >
      {bagian.map(({ state, n }) => (
        <span
          key={state}
          className={cn("h-full transition-[flex-grow] duration-500 first:rounded-l-full last:rounded-r-full motion-reduce:transition-none", NADA_BED[state].bar)}
          style={{ flexGrow: n, flexBasis: 0 }}
        />
      ))}
    </span>
  );
}

export function LegendaBed({ hitungan, className }: { hitungan: HitunganBed; className?: string }) {
  return (
    <ul aria-label="Keterangan warna" className={cn("flex flex-wrap gap-x-4 gap-y-1", className)}>
      {komposisiBed(hitungan).map(({ state, n }) => (
        <li key={state} className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <span aria-hidden="true" className={cn("size-2 rounded-sm", NADA_BED[state].bar)} />
          {NADA_BED[state].label}
          <span className="font-medium text-slate-900 tabular-nums">{n}</span>
        </li>
      ))}
    </ul>
  );
}
