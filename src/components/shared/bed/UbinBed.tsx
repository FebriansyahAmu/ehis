import Link from "next/link";
import { CalendarDays, CircleSlash } from "lucide-react";
import type { BedPeta, PenghuniPeta } from "@/lib/ruangan/petaBed";
import { cn } from "@/lib/ui/utils";
import { NADA_BED } from "./nadaBed";

function Penghuni({ penghuni: { nama, noRm, ket, href, tanda } }: { penghuni: PenghuniPeta }) {
  return (
    <div className="mt-1.5 border-t border-black/5 pt-1.5">
      <p className="truncate text-[11px] font-medium text-slate-800">
        {href ? (
          <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-lg">
            {nama}<span className="sr-only">, buka rekam medis</span>
          </Link>
        ) : nama}
      </p>
      <p className="flex items-center justify-between gap-1 text-[10px] text-slate-500 tabular-nums">
        <span className="truncate">{noRm ?? "—"}</span>
        {ket && (
          <span className="inline-flex shrink-0 items-center gap-0.5">
            <CalendarDays aria-hidden="true" className="size-2.5" />
            {ket}
          </span>
        )}
      </p>
      {tanda && <div className="mt-1.5">{tanda}</div>}
    </div>
  );
}

export function UbinBed({ bed: { kode, nama, state, penghuni } }: { bed: BedPeta }) {
  const nada = NADA_BED[state];
  const nonaktif = state === "inactive";
  return (
    <article
      className={cn(
        "relative h-full rounded-lg py-2 pr-2.5 pl-3 ring-1 transition-[box-shadow,background-color]",
        "has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:hover]:bg-sky-100/70 has-[a:hover]:shadow-sm",
        nada.surface,
      )}
    >
      <span aria-hidden="true" className={cn("absolute inset-y-2.5 left-0 w-0.5 rounded-full", nada.bar)} />
      <header className="flex items-center justify-between gap-2">
        <h4 className={cn("truncate text-[13px] font-semibold tabular-nums", nonaktif ? "text-slate-500" : "text-slate-900")}>{kode}</h4>
        <span className={cn("inline-flex shrink-0 items-center gap-1 text-[10px] font-medium", nada.text)}>
          {nonaktif ? <CircleSlash aria-hidden="true" className="size-3" /> : <span aria-hidden="true" className={cn("size-1.5 rounded-full", nada.bar)} />}
          {nada.label}
        </span>
      </header>
      <p className="truncate text-[10px] text-slate-500">{nama}</p>
      {penghuni && <Penghuni penghuni={penghuni} />}
    </article>
  );
}
