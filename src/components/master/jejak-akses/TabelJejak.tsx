import { useId, type ReactNode } from "react";
import { UserCheck } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/ui/utils";

export const RENTANG = ["7", "30", "90"] as const;
export type Rentang = (typeof RENTANG)[number];
export const OPSI_RENTANG = RENTANG.map((value) => ({ value, label: `${value} hari terakhir` }));

export const SEL = "border-b border-slate-100 px-3 py-2 align-top";

export function TabelJejak({ judul, kolom, memuat, children }: { judul: string; kolom: readonly string[]; memuat: boolean; children: ReactNode }) {
  const idJudul = useId();
  return (
    <div
      role="region"
      aria-labelledby={idJudul}
      tabIndex={0}
      className={cn(
        "relative max-h-[70vh] overflow-auto rounded-lg border border-slate-200 bg-white outline-none focus-visible:ring-2 focus-visible:ring-ring",
        memuat && "opacity-60",
      )}
    >
      <table className="w-full min-w-3xl border-separate border-spacing-0 text-left text-xs">
        <caption id={idJudul} className="sr-only">{judul}</caption>
        <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] text-slate-600">
          <tr>
            {kolom.map((nama) => (
              <th key={nama} scope="col" className="border-b border-slate-200 px-3 py-2 font-medium whitespace-nowrap">{nama}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function JejakKosong({ judul, ket, memuat }: { judul: string; ket: string; memuat: boolean }) {
  return (
    <Empty className={cn("rounded-lg bg-white py-10", memuat && "opacity-60")}>
      <EmptyHeader>
        <EmptyMedia variant="icon"><UserCheck aria-hidden="true" /></EmptyMedia>
        <EmptyTitle className="text-sm">{judul}</EmptyTitle>
        <EmptyDescription className="text-xs">{ket}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
