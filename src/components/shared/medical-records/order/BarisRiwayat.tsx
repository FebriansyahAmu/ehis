import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/ui/utils";

interface Props {
  judul: string;
  cito: boolean;
  status: { label: string; badge: string; dot: string };
  latar: string;
  lencana?: ReactNode;
  ringkas: ReactNode;
  aksi?: ReactNode;
  children: ReactNode;
}

export function BarisRiwayat({ judul, cito, status, latar, lencana, ringkas, aksi, children }: Props) {
  return (
    <Collapsible>
      <div className={cn("flex w-full flex-wrap items-center gap-2 px-4 py-2.5 transition-colors", latar)}>
        <CollapsibleTrigger className="group flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", status.dot)} />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-semibold text-slate-800">{judul}</span>
              {cito && <Badge className="bg-rose-600 px-1.5 text-[10px] font-bold text-white">CITO</Badge>}
              <Badge className={cn("text-[10px]", status.badge)}>{status.label}</Badge>
              {lencana}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 [&_svg]:size-2.5">{ringkas}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        {aksi}
      </div>
      <CollapsibleContent className="bg-slate-50/60 px-4 pt-1 pb-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}
