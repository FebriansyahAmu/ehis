import { ChevronDown } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { RencanaPantauDTO } from "@/lib/schemas/intensif/rencanaPantau";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { ringkasRencana, tulisPelaku } from "./teksRencana";

export function RiwayatRencana({ riwayat }: { riwayat: readonly RencanaPantauDTO[] }) {
  if (riwayat.length === 0) return null;
  return (
    <Collapsible className="mt-2">
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "group -ml-2 text-slate-700")}>
          Riwayat rencana <span className="tabular-nums">{riwayat.length}</span>
          <ChevronDown aria-hidden="true" className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="mt-1 divide-y divide-slate-100 border-t border-slate-100 text-xs tabular-nums">
          {riwayat.map((rencana) => {
            const { id, pada, ruanganNama, catatan, alasan } = rencana;
            return (
              <li key={id} className="py-2 break-words">
                <p className="font-medium text-slate-900">{ringkasRencana(rencana)}</p>
                <p className="text-[11px]/relaxed text-slate-600">{tulisPelaku(rencana)}, <time dateTime={pada}>{waktuSingkat(pada)}</time>, {ruanganNama}</p>
                {[alasan && `Alasan: ${alasan}`, catatan && `Catatan: ${catatan}`].filter(Boolean).map((teks) => <p key={teks} className="text-[11px]/relaxed whitespace-pre-line text-slate-700">{teks}</p>)}
              </li>
            );
          })}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
