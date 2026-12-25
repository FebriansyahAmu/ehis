import type { LucideIcon } from "lucide-react";

export function KepalaDaftar({ ikon: Ikon, judul, ket }: { ikon: LucideIcon; judul: string; ket: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 px-1">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
        <Ikon aria-hidden="true" className="size-3.5 self-center text-amber-700" />
        {judul}
      </h3>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {ket}
      </p>
    </div>
  );
}
