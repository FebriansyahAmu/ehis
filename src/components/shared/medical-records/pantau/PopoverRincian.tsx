import { useRef, useState, type ReactNode } from "react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/ui/utils";

export type SetelahTutup = <T>(jalankan: (isi: T) => void) => (isi: T) => void;

export function PopoverRincian({ label, judul, isi, className, children }: {
  label: string;
  judul: string;
  isi: ReactNode;
  className?: string;
  children: (setelahTutup: SetelahTutup) => ReactNode;
}) {
  const pemicu = useRef<HTMLButtonElement>(null);
  const [buka, setBuka] = useState(false);

  const setelahTutup: SetelahTutup = (jalankan) => (terpilih) => {
    pemicu.current?.focus();
    setBuka(false);
    jalankan(terpilih);
  };

  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger asChild>
        <Button
          ref={pemicu}
          type="button"
          variant="ghost"
          size="xs"
          aria-label={label}
          className={cn(SENTUH, "px-1.5 text-[11px] font-semibold tabular-nums data-[state=open]:bg-emerald-50 data-[state=open]:text-emerald-900", className)}
        >
          {isi}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="center" aria-label={judul} className="relative max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3">
        {children(setelahTutup)}
      </PopoverContent>
    </Popover>
  );
}
