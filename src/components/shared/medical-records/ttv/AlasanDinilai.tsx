import { CircleSlash2, X } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/ui/utils";
import { ALASAN_PER_PARAMETER, LABEL_ALASAN, LABEL_PARAMETER, type AlasanTidakDinilai, type ParameterVital } from "@/lib/vital/parameter";

export function MenuAlasan<T extends string>({ judul, opsi, label, onPilih }: {
  judul: string;
  opsi: readonly T[];
  label: Record<T, string>;
  onPilih: (alasan: T) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${judul} tidak dinilai, pilih alasan`} className={cn(SENTUH, "text-slate-500 hover:text-slate-900")}>
          <CircleSlash2 aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-[11px] font-medium text-slate-600">{judul} tidak dinilai karena</DropdownMenuLabel>
        {opsi.map((alasan) => (
          <DropdownMenuItem key={alasan} onSelect={() => onPilih(alasan)} className="text-xs">{label[alasan]}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AlasanTertulis({ judul, teks, onHapus }: { judul: string; teks: string; onHapus: () => void }) {
  return (
    <div className="flex h-8 items-center gap-1 rounded-md bg-slate-100 pr-1 pl-2.5">
      <span className="min-w-0 flex-1 truncate text-xs text-slate-700" title={teks}>{teks}</span>
      <Button type="button" variant="ghost" size="icon-xs" onClick={onHapus} aria-label={`Isi lagi ${judul}`} className={cn(SENTUH, "text-slate-600 hover:bg-white")}>
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}

export const TombolAlasan = ({ parameter, onPilih }: { parameter: ParameterVital; onPilih: (alasan: AlasanTidakDinilai) => void }) => (
  <MenuAlasan judul={LABEL_PARAMETER[parameter]} opsi={ALASAN_PER_PARAMETER[parameter]} label={LABEL_ALASAN} onPilih={onPilih} />
);

export const AlasanTerpilih = ({ parameter, alasan, onHapus }: { parameter: ParameterVital; alasan: AlasanTidakDinilai; onHapus: () => void }) => (
  <AlasanTertulis judul={LABEL_PARAMETER[parameter].toLowerCase()} teks={LABEL_ALASAN[alasan]} onHapus={onHapus} />
);
