"use client";

// Pemilih petugas Radiologi dari roster penugasan (SDM Assignment): satu (dokter penanda tangan) atau
// beberapa (radiografer pelaksana). Pencarian ketik; pilihan ditandai centang, bukan warna saja.
// Komponen shadcn: Popover · Command · Button.

import { useState, type Ref } from "react";
import { Check, ChevronsUpDown, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { RadPetugasDTO } from "@/lib/schemas/rad/radOrder";

export function PilihPetugas({
  id, petugas, nilai, onUbah, banyak = false, memuat, placeholder, labelledBy, describedBy, salah, ref,
}: {
  id: string;
  petugas: readonly RadPetugasDTO[];
  /** pegawaiId terpilih. */
  nilai: readonly string[];
  onUbah: (ids: string[]) => void;
  banyak?: boolean;
  memuat?: boolean;
  placeholder: string;
  labelledBy: string;
  describedBy?: string;
  salah?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  const [buka, setBuka] = useState(false);
  const terpilih = petugas.filter((p) => nilai.includes(p.pegawaiId));
  const teks = terpilih.map((p) => p.namaTampil).join(", ");

  function pilih(pid: string) {
    if (!banyak) { onUbah([pid]); setBuka(false); return; }
    onUbah(nilai.includes(pid) ? nilai.filter((x) => x !== pid) : [...nilai, pid]);
  }

  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger asChild>
        <Button
          ref={ref}
          id={id}
          type="button"
          variant="outline"
          size="xs"
          role="combobox"
          aria-expanded={buka}
          aria-labelledby={`${labelledBy} ${id}`}
          aria-describedby={describedBy}
          aria-invalid={salah || undefined}
          className={cn(SENTUH, "h-8 w-full justify-start bg-white px-2.5 font-normal", !teks && "text-muted-foreground")}
        >
          <UserRound aria-hidden="true" className="text-slate-400" />
          <span className="min-w-0 flex-1 truncate text-left">{teks || (memuat ? "Memuat petugas…" : placeholder)}</span>
          <ChevronsUpDown aria-hidden="true" className="text-slate-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent data-accent="teal" align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command>
          <CommandInput placeholder="Cari nama…" className="h-9 text-xs" />
          <CommandList className="max-h-60">
            <CommandEmpty className="px-3 py-4 text-center text-xs text-muted-foreground">
              {petugas.length === 0 ? "Belum ada petugas yang ditugaskan ke Radiologi" : "Nama tidak ditemukan"}
            </CommandEmpty>
            <div className="p-1">
              {petugas.map((p) => {
                const aktif = nilai.includes(p.pegawaiId);
                return (
                  <CommandItem key={p.pegawaiId} value={`${p.namaTampil} ${p.pegawaiId}`} onSelect={() => pilih(p.pegawaiId)} className="text-xs">
                    <Check aria-hidden="true" className={cn("size-3.5", aktif ? "text-teal-700" : "opacity-0")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-slate-900">{p.namaTampil}</span>
                      {p.profesi && <span className="block truncate text-[11px] text-muted-foreground">{p.profesi}</span>}
                    </span>
                    {aktif && <span className="sr-only">dipilih</span>}
                  </CommandItem>
                );
              })}
            </div>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
