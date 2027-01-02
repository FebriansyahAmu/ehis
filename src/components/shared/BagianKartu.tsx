import { useId, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/ui/utils";

export interface Lipatan {
  buka: boolean;
  onBuka: (buka: boolean) => void;
}

function TombolLipat({ children }: { children: ReactNode }) {
  return (
    <CollapsibleTrigger className="group relative -mx-1.5 -my-0.5 flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left transition-colors outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none pointer-coarse:before:absolute pointer-coarse:before:-inset-y-2.5 pointer-coarse:before:inset-x-0">
      {children}
      <ChevronDown aria-hidden="true" className="size-4 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
    </CollapsibleTrigger>
  );
}

export function BagianKartu({ judul, ket, aksi, lipat, ringkas, className, children }: {
  judul: string;
  ket?: ReactNode;
  aksi?: ReactNode;
  lipat?: Lipatan;
  ringkas?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const isi = (
    <section aria-labelledby={id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={id} className="text-[13px] font-semibold text-slate-900">{lipat ? <TombolLipat>{judul}</TombolLipat> : judul}</h3>
          {ket && <p className="text-[11px]/relaxed text-slate-600 tabular-nums">{ket}</p>}
        </div>
        {aksi}
      </div>
      {lipat ? (
        <>
          {!lipat.buka && ringkas && <div className="mt-2">{ringkas}</div>}
          <CollapsibleContent className="-mx-1 overflow-hidden px-1 data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
            <div className="pt-2 pb-0.5">{children}</div>
          </CollapsibleContent>
        </>
      ) : <div className="mt-2">{children}</div>}
    </section>
  );
  return (
    <Card className={cn(KARTU, "min-w-0 p-4", className)}>
      {lipat ? <Collapsible open={lipat.buka} onOpenChange={lipat.onBuka}>{isi}</Collapsible> : isi}
    </Card>
  );
}
