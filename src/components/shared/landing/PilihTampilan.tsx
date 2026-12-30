import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "./Segmen";

export type Tampilan = "kartu" | "daftar";

const PILIHAN = [
  { nilai: "kartu", ikon: LayoutGrid, label: "Tampilan kartu" },
  { nilai: "daftar", ikon: List, label: "Tampilan daftar" },
] as const;

export function PilihTampilan({ tampilan, onUbah, className }: { tampilan: Tampilan; onUbah: (tampilan: Tampilan) => void; className?: string }) {
  return (
    <div role="group" aria-label="Tampilan" className={cn("inline-flex gap-0.5 rounded-lg bg-slate-100 p-0.5", className)}>
      {PILIHAN.map(({ nilai, ikon: Ikon, label }) => (
        <button
          key={nilai}
          type="button"
          aria-pressed={tampilan === nilai}
          aria-label={label}
          title={label}
          onClick={() => onUbah(nilai)}
          className={cn(
            SENTUH,
            "flex size-6 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            tampilan === nilai ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800",
          )}
        >
          <Ikon aria-hidden="true" className="size-3.5" />
        </button>
      ))}
    </div>
  );
}
