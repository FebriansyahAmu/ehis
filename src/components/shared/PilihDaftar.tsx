"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SENTUH } from "@/components/shared/landing/Segmen";
import type { AtributMedan } from "@/components/shared/Medan";
import { cn } from "@/lib/ui/utils";

export interface OpsiDaftar {
  id: string;
  nama: string;
  ket?: string;
}

export function PilihDaftar({
  opsi,
  nilai,
  onPilih,
  memuat = false,
  placeholder,
  kosong,
  atribut,
}: {
  opsi: readonly OpsiDaftar[];
  nilai: string | null;
  onPilih: (id: string) => void;
  memuat?: boolean;
  placeholder: string;
  kosong: string;
  atribut: AtributMedan;
}) {
  const [buka, setBuka] = useState(false);
  const terpilih = opsi.find((o) => o.id === nilai);

  return (
    <Popover open={buka} onOpenChange={setBuka} modal>
      <PopoverTrigger asChild>
        <Button
          {...atribut}
          type="button"
          variant="outline"
          size="xs"
          role="combobox"
          aria-expanded={buka}
          aria-labelledby={`${atribut.id}-label ${atribut.id}`}
          className={cn(
            SENTUH,
            "h-8 w-full justify-start border-0 bg-slate-100 px-2.5 font-normal shadow-none aria-invalid:bg-rose-50 aria-invalid:ring-1 aria-invalid:ring-rose-300",
            !terpilih && "text-muted-foreground",
          )}
        >
          <span className="min-w-0 flex-1 truncate text-left">
            {terpilih?.nama ?? (memuat ? "Memuat pilihan…" : placeholder)}
          </span>
          <ChevronsUpDown aria-hidden="true" className="text-slate-500" />
        </Button>
      </PopoverTrigger>
      <PopoverContent data-accent="emerald" align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command>
          <CommandInput placeholder="Cari nama…" className="h-9 text-xs" />
          <CommandList className="relative max-h-60">
            <CommandEmpty className="px-3 py-4 text-center text-xs text-muted-foreground">
              {opsi.length === 0 ? kosong : "Nama tidak ditemukan"}
            </CommandEmpty>
            <div className="p-1">
              {opsi.map((o) => (
                <CommandItem
                  key={o.id}
                  value={`${o.nama} ${o.id}`}
                  onSelect={() => {
                    onPilih(o.id);
                    setBuka(false);
                  }}
                  className="text-xs"
                >
                  <Check aria-hidden="true" className={cn("size-3.5", o.id === nilai ? "text-emerald-700" : "opacity-0")} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.nama}</span>
                    {o.ket && <span className="block truncate text-[11px] text-muted-foreground">{o.ket}</span>}
                  </span>
                  {o.id === nilai && <span className="sr-only">dipilih</span>}
                </CommandItem>
              ))}
            </div>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
