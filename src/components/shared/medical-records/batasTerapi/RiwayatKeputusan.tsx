import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { KeputusanBatasDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { cn } from "@/lib/ui/utils";
import { tulisPenetapan } from "./KartuStatus";
import { LencanaResusitasi } from "./LencanaResusitasi";
import { adaRincian, RincianKeputusan } from "./RincianKeputusan";

function Baris({ keputusan }: { keputusan: KeputusanBatasDTO }) {
  const berisi = adaRincian(keputusan);
  return (
    <Collapsible>
      <CollapsibleTrigger disabled={!berisi} className="group flex w-full items-start gap-3 px-4 py-3 text-left outline-none enabled:hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1">
            <LencanaResusitasi status={keputusan.status} />
            {!keputusan.perawatanIni && <BadgeNada tone="slate">Perawatan sebelumnya</BadgeNada>}
            {keputusan.aksi === "Lama" && <BadgeNada tone="slate">Dari formulir lama</BadgeNada>}
          </span>
          <span className="mt-1 block text-[11px]/relaxed text-slate-600 tabular-nums">{tulisPenetapan(keputusan)}</span>
        </span>
        {berisi && <ChevronDown aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />}
      </CollapsibleTrigger>
      <CollapsibleContent className="px-4 pb-4"><RincianKeputusan keputusan={keputusan} /></CollapsibleContent>
    </Collapsible>
  );
}

export function RiwayatKeputusan({ riwayat }: { riwayat: readonly KeputusanBatasDTO[] }) {
  const id = useId();
  if (riwayat.length === 0) return null;
  return (
    <Card className={cn(KARTU, "min-w-0")}>
      <section aria-labelledby={id}>
        <h3 id={id} className="px-4 py-3 text-[13px] font-semibold text-slate-900">
          Riwayat status <span className="font-normal text-muted-foreground tabular-nums">{riwayat.length}</span>
        </h3>
        <ol className="divide-y divide-slate-100 border-t border-slate-100">
          {riwayat.map((k) => <li key={k.id}><Baris keputusan={k} /></li>)}
        </ol>
      </section>
    </Card>
  );
}
