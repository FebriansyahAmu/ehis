import { Plus, X } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BATAS_CAIRAN } from "@/lib/schemas/intakeOutput/intakeOutput";
import { cn } from "@/lib/ui/utils";
import { rapikanVolume, type BarisIsian } from "./isianCairan";

const TANPA_JENIS = "-";

interface Props {
  kunci: string;
  baris: BarisIsian;
  label: string;
  jenis: readonly string[];
  tambahan: boolean;
  galat?: string;
  onUbah: (perubahan: Partial<Pick<BarisIsian, "jenis" | "volume">>) => void;
  onTambah: (() => void) | null;
  onBuang: () => void;
}

function Jenis({ kunci, baris, label, jenis, onUbah }: Pick<Props, "kunci" | "baris" | "label" | "jenis" | "onUbah">) {
  if (jenis.length === 0) {
    return (
      <Input
        aria-label={`Jenis ${label}`}
        type="text"
        placeholder="Jenis"
        autoComplete="off"
        maxLength={BATAS_CAIRAN.teks}
        value={baris.jenis}
        onChange={(e) => onUbah({ jenis: e.target.value })}
        className="h-8 min-w-0 bg-white text-xs placeholder:text-slate-500 md:text-xs"
      />
    );
  }
  return (
    <Select value={baris.jenis} onValueChange={(nilai) => onUbah({ jenis: nilai === TANPA_JENIS ? "" : nilai })}>
      <SelectTrigger id={`${kunci}-jenis`} aria-label={`Jenis ${label}`} size="sm" className="w-full min-w-0 bg-white px-2.5 text-xs data-[placeholder]:text-slate-500">
        <SelectValue placeholder="Jenis" />
      </SelectTrigger>
      <SelectContent>
        {baris.jenis && <SelectItem value={TANPA_JENIS} className="text-xs text-slate-600">Tidak dirinci</SelectItem>}
        {jenis.map((j) => <SelectItem key={j} value={j} className="text-xs">{j}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function BarisVolume({ kunci, baris, label, jenis, tambahan, galat, onUbah, onTambah, onBuang }: Props) {
  return (
    <div data-medan={kunci} className="grid grid-cols-[minmax(0,1fr)_6.5rem_1.5rem] items-center gap-x-2 gap-y-1 @sm:grid-cols-[7.5rem_minmax(0,1fr)_6.5rem_1.5rem]">
      <Label htmlFor={kunci} className={cn("col-span-full text-xs text-slate-800 @sm:col-span-1", tambahan && "sr-only @sm:not-sr-only @sm:text-slate-500")}>
        {label}<span className="sr-only">, volume dalam mL</span>
      </Label>
      <Jenis kunci={kunci} baris={baris} label={label} jenis={jenis} onUbah={onUbah} />
      <div className="relative">
        <Input
          id={kunci}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={baris.volume}
          onChange={(e) => onUbah({ volume: rapikanVolume(e.target.value) })}
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat ? `${kunci}-galat` : undefined}
          className="h-8 bg-white pr-9 text-right font-semibold tabular-nums"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-slate-500">mL</span>
      </div>
      {tambahan ? (
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`Buang baris ${label} ini`} className={cn(SENTUH, "text-slate-500 hover:text-rose-700")} onClick={onBuang}><X aria-hidden="true" /></Button>
      ) : (
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`Tambah baris ${label}`} title="Tambah baris" disabled={!onTambah} className={cn(SENTUH, "text-slate-500 hover:text-slate-900")} onClick={onTambah ?? undefined}><Plus aria-hidden="true" /></Button>
      )}
      {galat && <p id={`${kunci}-galat`} className="col-span-full text-right text-[11px] text-rose-700">{galat}</p>}
    </div>
  );
}
