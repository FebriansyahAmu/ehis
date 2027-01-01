import type { JamCairanDTO } from "@/lib/schemas/intensif/cairan";
import { cn } from "@/lib/ui/utils";
import { BarisCairan, type BatalkanEntri } from "../../cairan/BarisCairan";
import { selisihMl } from "../../cairan/katalogCairan";
import { artiLaju, tulisLaju } from "./teksCairan";

export function CairanJam({ jam: { entri, balans, laju }, onBatalkan }: { jam: JamCairanDTO; onBatalkan: BatalkanEntri | null }) {
  if (entri.length === 0 && balans === null) return null;
  return (
    <section aria-label="Cairan jam ini" className="border-t border-slate-100 pt-3 tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h4 className="text-xs font-semibold text-slate-900">Cairan</h4>
        {balans !== null && <p className="text-[11px] text-slate-600">Balans sampai jam ini <span className="font-semibold text-slate-900">{selisihMl(balans)}</span></p>}
      </div>
      {laju && (
        <p className={cn("mt-1 text-[11px]/relaxed text-slate-600", laju.kurang && "text-amber-900")}>
          Urine {tulisLaju(laju)} mL/kg/jam. {artiLaju(laju)}
        </p>
      )}
      {entri.length === 0 && <p className="mt-1 text-[11px] text-slate-600">Belum ada cairan yang dicatat di jam ini.</p>}
      <ul className="divide-y divide-slate-100">
        {entri.map((e) => <BarisCairan key={e.id} entri={e} onBatalkan={onBatalkan} />)}
      </ul>
    </section>
  );
}
