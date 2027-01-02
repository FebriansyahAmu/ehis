import { ChevronDown, Droplets, Plus, Printer } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import type { JenisCetakLembar } from "@/components/cetakan/lembarPantau/CetakLembarPantau";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/ui/utils";

interface Aksi {
  sebutan: string;
  jalankan: () => void;
}

interface Props {
  cairan: Aksi | null;
  pengukuran: Aksi | null;
  lembarKosong: boolean;
  onCetak: (jenis: JenisCetakLembar) => void;
}

export function AksiLembar({ cairan, pengukuran, lembarKosong, onCetak }: Props) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="xs" className={SENTUH}><Printer aria-hidden="true" />Cetak<ChevronDown aria-hidden="true" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" data-accent="emerald" className="w-60">
          <DropdownMenuItem className="text-xs" onSelect={() => onCetak("terisi")}>Lembar yang sedang dibuka</DropdownMenuItem>
          {lembarKosong && (
            <DropdownMenuItem className="flex-col items-start gap-0 text-xs" onSelect={() => onCetak("kosong")}>
              Lembar kosong
              <span className="text-[11px] text-slate-600">Cadangan saat sistem tidak bisa dibuka</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {cairan && <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={cairan.jalankan}><Droplets aria-hidden="true" />{cairan.sebutan}</Button>}
      {pengukuran && <Button type="button" size="xs" className={cn(SENTUH, TOMBOL_UTAMA)} onClick={pengukuran.jalankan}><Plus aria-hidden="true" />{pengukuran.sebutan}</Button>}
    </div>
  );
}
