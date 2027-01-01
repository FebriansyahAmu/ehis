import { FileClock } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { labelBagian } from "@/lib/akses/labelBagian";
import type { CatatanSusulanDTO } from "@/lib/schemas/akses/akses";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

export function CatatanSusulan({ susulan }: { susulan: readonly CatatanSusulanDTO[] }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "text-sky-900 hover:bg-sky-100")}>
          <FileClock aria-hidden="true" /> {susulan.length} catatan susulan
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="relative max-h-72 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3 text-xs">
        <p className="mb-2 text-[11px] text-slate-600">Ditulis petugas ruangan sebelumnya sesudah pasien pindah.</p>
        <ul className="flex flex-col gap-2">
          {susulan.map(({ nama, bagian, pada }) => (
            <li key={`${nama}-${pada}`}>
              <span className="block font-medium text-slate-900">{nama}</span>
              <span className="block text-slate-700 tabular-nums">{bagian.map(labelBagian).join(", ")}, {waktuSingkat(pada)}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
