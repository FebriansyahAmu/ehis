import { useRef, useState, type ComponentProps } from "react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/ui/utils";
import type { AksiBaris } from "../ttv/useTargetKoreksi";
import { RincianUkur } from "./RincianUkur";

export function RincianKolom({ baris, aksi, ...rincian }: ComponentProps<typeof RincianUkur>) {
  const pemicu = useRef<HTMLButtonElement>(null);
  const [buka, setBuka] = useState(false);

  const lewatPemicu = (jalankan: AksiBaris["onKoreksi"]): AksiBaris["onKoreksi"] => (target) => {
    pemicu.current?.focus();
    setBuka(false);
    jalankan(target);
  };

  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger asChild>
        <Button
          ref={pemicu}
          type="button"
          variant="ghost"
          size="xs"
          aria-label={`Rincian pengukuran jam ${baris.jam}`}
          className={cn(SENTUH, "px-1.5 text-[11px] font-semibold tabular-nums data-[state=open]:bg-emerald-50 data-[state=open]:text-emerald-900", baris.ditarik ? "text-slate-500 line-through" : "text-emerald-800")}
        >
          {baris.jam}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="center" aria-label={`Pengukuran jam ${baris.jam}`} className="relative max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3">
        <RincianUkur {...rincian} baris={baris} aksi={aksi && { onKoreksi: lewatPemicu(aksi.onKoreksi), onBatalkan: lewatPemicu(aksi.onBatalkan) }} />
      </PopoverContent>
    </Popover>
  );
}
