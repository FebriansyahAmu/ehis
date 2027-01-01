import { CircleSlash2, X } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/ui/utils";
import { ALASAN_PER_PARAMETER, LABEL_ALASAN, LABEL_PARAMETER, type AlasanTidakDinilai, type ParameterVital } from "@/lib/vital/parameter";

export function TombolAlasan({ parameter, onPilih }: { parameter: ParameterVital; onPilih: (alasan: AlasanTidakDinilai) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`${LABEL_PARAMETER[parameter]} tidak dinilai, pilih alasan`}
          className={cn(SENTUH, "text-slate-500 hover:text-slate-900")}
        >
          <CircleSlash2 aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-[11px] font-medium text-slate-600">{LABEL_PARAMETER[parameter]} tidak dinilai karena</DropdownMenuLabel>
        {ALASAN_PER_PARAMETER[parameter].map((alasan) => (
          <DropdownMenuItem key={alasan} onSelect={() => onPilih(alasan)} className="text-xs">{LABEL_ALASAN[alasan]}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AlasanTerpilih({ parameter, alasan, onHapus }: { parameter: ParameterVital; alasan: AlasanTidakDinilai; onHapus: () => void }) {
  return (
    <div className="flex h-8 items-center gap-1 rounded-md bg-slate-100 pr-1 pl-2.5">
      <span className="min-w-0 flex-1 truncate text-xs text-slate-700" title={LABEL_ALASAN[alasan]}>{LABEL_ALASAN[alasan]}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        onClick={onHapus}
        aria-label={`Isi lagi ${LABEL_PARAMETER[parameter].toLowerCase()}`}
        className={cn(SENTUH, "text-slate-600 hover:bg-white")}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}
