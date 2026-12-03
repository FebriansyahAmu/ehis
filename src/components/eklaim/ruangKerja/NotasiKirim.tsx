"use client";

// Notasi string yang dikirim ke E-Klaim (C-T5) — `I21.0#E11.9` · `37.22#00.45+2` — dalam Collapsible, supaya
// koder bisa mencocokkan dengan aplikasi E-Klaim bila perlu. Dipakai koding iDRG & INA-CBG.
// Komponen shadcn: Collapsible.

import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { notasi, type DraftKoding } from "./kodingDraft";

export default function NotasiKirim({ draft }: { draft: DraftKoding }) {
  if (draft.dx.length === 0 && draft.px.length === 0) return null;
  return (
    <Collapsible className="rounded-lg bg-slate-50">
      <CollapsibleTrigger className="group/not flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600">
        <ChevronDown aria-hidden="true" className="size-3 transition-transform group-data-[state=open]/not:rotate-180" />
        Notasi yang dikirim ke E-Klaim
      </CollapsibleTrigger>
      <CollapsibleContent className="px-2.5 pb-2">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
          <dt className="text-muted-foreground">diagnosa</dt>
          <dd className="font-medium break-all tabular-nums">{notasi(draft.dx) || "—"}</dd>
          <dt className="text-muted-foreground">procedure</dt>
          <dd className="font-medium break-all tabular-nums">{notasi(draft.px) || "—"}</dd>
        </dl>
        <p className="mt-1.5 text-[10px] text-muted-foreground">
          <span className="tabular-nums">#</span> pemisah kode · <span className="tabular-nums">+N</span> jumlah · kode prosedur
          berulang = setting berbeda
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}
