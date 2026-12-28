"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/ui/utils";
import { UNIT_CATEGORY_CFG } from "../../kolom/kategoriRuangan";
import { kelompokkanKolom } from "../../kolom/kolomRuangan";
import { kapital, useSebutan } from "../sebutan";
import type { RuanganMatriks } from "../useMatriks";

interface Props {
  ruangan: readonly RuanganMatriks[];
  dipilih: RuanganMatriks;
  jumlah: ReadonlyMap<string, number>;
  onPilih: (id: string) => void;
}

export function PilihRuangan({ ruangan, dipilih, jumlah, onPilih }: Props) {
  const sebutan = kapital(useSebutan().ruangan);
  const [buka, setBuka] = useState(false);
  const posisi = ruangan.findIndex((r) => r.id === dipilih.id);
  const geser = (arah: 1 | -1) => onPilih(ruangan[(posisi + arah + ruangan.length) % ruangan.length].id);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <Button type="button" variant="outline" size="icon-sm" onClick={() => geser(-1)} disabled={ruangan.length < 2} aria-label={`${sebutan} sebelumnya`} className={cn(SENTUH, "shadow-none")}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Popover open={buka} onOpenChange={setBuka}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" aria-label={`${sebutan} ${dipilih.nama}, ganti`} className="min-w-0 flex-1 justify-start gap-2 shadow-none sm:w-72 sm:flex-none">
            <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", UNIT_CATEGORY_CFG[dipilih.category].dot)} />
            <span className="min-w-0 flex-1 truncate text-left m-xs font-semibold">{dipilih.nama}</span>
            <ChevronsUpDown aria-hidden="true" className="size-3.5 text-slate-500" />
          </Button>
        </PopoverTrigger>
        <PopoverContent data-accent="emerald" align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
          <Command>
            <CommandInput placeholder={`Cari ${sebutan.toLowerCase()}`} />
            <CommandList>
              <CommandEmpty className="py-6 text-center text-xs text-muted-foreground">{sebutan} tidak ditemukan</CommandEmpty>
              {kelompokkanKolom(ruangan).map(({ unitId, nama, jalur, isi }) => (
                <CommandGroup key={unitId} heading={nama}>
                  {isi.map((r) => (
                    <CommandItem
                      key={r.id}
                      value={r.id}
                      keywords={[r.nama, r.kode, jalur]}
                      onSelect={() => {
                        onPilih(r.id);
                        setBuka(false);
                      }}
                      className="text-xs"
                    >
                      <Check aria-hidden="true" className={cn("size-3.5", r.id !== dipilih.id && "opacity-0")} />
                      <span className="min-w-0 flex-1 truncate">{r.nama}</span>
                      <span className="text-muted-foreground tabular-nums">{jumlah.get(r.id) ?? 0}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <Button type="button" variant="outline" size="icon-sm" onClick={() => geser(1)} disabled={ruangan.length < 2} aria-label={`${sebutan} berikutnya`} className={cn(SENTUH, "shadow-none")}>
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}
