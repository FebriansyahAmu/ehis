import { useId, type ReactNode } from "react";

export const KISI = "grid grid-cols-2 items-start gap-x-3 gap-y-2.5 @lg:grid-cols-4 @3xl:grid-cols-6";

export function BagianIsian({ judul, ket, children }: { judul: string; ket?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section role="group" aria-labelledby={id} className="grid gap-x-4 gap-y-2 border-t border-slate-100 pt-3 first:border-0 first:pt-0 @4xl:grid-cols-[7.5rem_minmax(0,1fr)]">
      <div>
        <h3 id={id} className="text-xs font-semibold text-slate-900">{judul}</h3>
        {ket && <div className="text-[11px] text-slate-600 tabular-nums">{ket}</div>}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </section>
  );
}
