import { useId, type ReactNode } from "react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/ui/utils";

export function BagianKartu({ judul, ket, aksi, className, children }: {
  judul: string;
  ket?: ReactNode;
  aksi?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Card className={cn(KARTU, "min-w-0 p-4", className)}>
      <section aria-labelledby={id}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 id={id} className="text-[13px] font-semibold text-slate-900">{judul}</h3>
            {ket && <p className="text-[11px]/relaxed text-slate-600 tabular-nums">{ket}</p>}
          </div>
          {aksi}
        </div>
        <div className="mt-2">{children}</div>
      </section>
    </Card>
  );
}
