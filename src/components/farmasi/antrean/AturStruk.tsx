import { useId } from "react";
import { Printer } from "lucide-react";
import { AturanStruk } from "@/components/antrean/shared/AturanStruk";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

export function AturStruk() {
  const id = useId();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="xs" className={SENTUH}>
          <Printer aria-hidden="true" />
          Atur struk
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        data-accent="emerald"
        aria-labelledby={`${id}-judul`}
        aria-describedby={`${id}-ket`}
        className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-4 rounded-xl"
      >
        <PopoverHeader>
          <PopoverTitle id={`${id}-judul`} className="text-sm font-semibold">
            Struk nomor farmasi
          </PopoverTitle>
          <PopoverDescription id={`${id}-ket`} className="text-xs">
            Hanya berlaku di komputer ini.
          </PopoverDescription>
        </PopoverHeader>
        <AturanStruk ukuran="meja" />
      </PopoverContent>
    </Popover>
  );
}
