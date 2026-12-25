import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { cn } from "@/lib/ui/utils";
import type { BarisBeda } from "./updateSepTypes";

export function PerubahanSep({ beda }: { beda: readonly BarisBeda[] }) {
  return (
    <Card className={cn(KARTU, "gap-2.5 rounded-xl p-4 shadow-xs")}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Perubahan</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{beda.length}</span>
      </div>
      {beda.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {beda.map((r) => (
            <li key={r.medan} className="rounded-lg bg-amber-50/70 px-2.5 py-2 ring-1 ring-amber-200/70 ring-inset">
              <p className="text-[11px] font-medium text-amber-900">{r.label}</p>
              <p className="text-[11px] text-slate-500 line-through decoration-slate-400 wrap-break-word">{r.sebelum}</p>
              <p className="text-xs text-slate-900 wrap-break-word">{r.sesudah}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Belum ada perubahan. Ubah isian di kiri — daftar ini terisi otomatis.</p>
      )}
    </Card>
  );
}

export const barisKonfirmasi = (beda: readonly BarisBeda[]) =>
  beda.map((r) => [
    r.label,
    <span key={r.medan}>
      <span className="font-normal text-muted-foreground line-through decoration-slate-400">{r.sebelum}</span>
      <ArrowRight aria-label="menjadi" className="mx-1 inline size-3 text-slate-400" />
      {r.sesudah}
    </span>,
  ] as const);
