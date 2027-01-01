import { useId, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import type { AtributMedan } from "@/components/shared/Medan";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cariSmf, SMF_LIST } from "@/lib/konsultasi/smf";
import { cn } from "@/lib/ui/utils";

const Singkatan = ({ children }: { children: string }) => (
  <span aria-hidden="true" className="w-9 shrink-0 rounded bg-slate-100 py-0.5 text-center text-[10px] font-semibold text-slate-700">{children}</span>
);

export function PilihSmf({ atribut, nilai, onPilih }: { atribut: AtributMedan; nilai: string; onPilih: (smfId: string) => void }) {
  const idDaftar = useId();
  const [buka, setBuka] = useState(false);
  const terpilih = cariSmf(nilai);

  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger asChild>
        <button
          type="button"
          {...atribut}
          role="combobox"
          aria-expanded={buka}
          aria-controls={idDaftar}
          className={cn(
            "flex h-8 w-full min-w-0 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-left text-xs text-slate-600 transition-colors outline-none hover:bg-slate-50",
            "focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 aria-invalid:border-rose-300 aria-invalid:bg-rose-50/60",
            terpilih && "border-slate-300 text-slate-900",
          )}
        >
          {terpilih && <Singkatan>{terpilih.singkatan}</Singkatan>}
          <span className="min-w-0 flex-1 truncate">{terpilih?.nama ?? "Pilih SMF"}</span>
          <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
        </button>
      </PopoverTrigger>
      <PopoverContent id={idDaftar} align="start" sideOffset={6} data-accent="sky" className="z-60 w-(--radix-popover-trigger-width) min-w-72 p-0">
        <Command label="Pilih SMF">
          <CommandInput placeholder="Cari SMF" className="text-base md:text-sm" />
          <CommandList className="relative max-h-64 p-1">
            <CommandEmpty className="px-3 py-5 text-center text-xs text-slate-600">SMF tidak ditemukan.</CommandEmpty>
            {SMF_LIST.map(({ id, nama, singkatan }) => (
              <CommandItem
                key={id}
                value={id}
                keywords={[nama, singkatan]}
                onSelect={() => {
                  onPilih(id);
                  setBuka(false);
                }}
                className="gap-2 py-1.5 text-xs text-slate-900"
              >
                <Singkatan>{singkatan}</Singkatan>
                <span className="min-w-0 flex-1">{nama}</span>
                {id === nilai && <Check aria-label="terpilih" className="size-3.5 text-sky-700" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
