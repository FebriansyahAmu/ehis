import type { KelasRawat } from "@/lib/ruangan/jenisRuangan";
import { cn } from "@/lib/ui/utils";
import { NADA_KELAS } from "./nadaBed";

export function IkonKelas({ kelas, className }: { kelas: KelasRawat; className?: string }) {
  const { icon: Ikon, tile } = NADA_KELAS[kelas];
  return (
    <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", tile, className)}>
      <Ikon className="size-3.5" />
    </span>
  );
}

export function KelasChip({ kelas, label, className }: { kelas: KelasRawat; label?: string; className?: string }) {
  const nada = NADA_KELAS[kelas];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-slate-700", className)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", nada.dot)} />
      <span className="truncate">{label ?? nada.label}</span>
    </span>
  );
}
