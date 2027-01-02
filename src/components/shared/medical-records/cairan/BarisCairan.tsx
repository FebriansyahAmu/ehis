import { Undo2 } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { ARAH, labelKategori, mL } from "./katalogCairan";

export type BatalkanEntri = (entri: IOEntryDTO) => void;

const sebabBatal = ({ oleh, pada, alasan }: NonNullable<IOEntryDTO["batal"]>): string =>
  `Dibatalkan${oleh ? ` ${oleh}` : ""}, ${waktuSingkat(pada)}. ${alasan ? `Alasan: ${alasan}` : "Alasannya tidak tercatat"}`;

export function BarisCairan({ entri, onBatalkan }: { entri: IOEntryDTO; onBatalkan: BatalkanEntri | null }) {
  const { tipe, kategori, subKategori, volume, waktu, catatan, pencatat, lain, asal, batal } = entri;
  const nama = labelKategori(tipe, kategori);
  const dicoret = batal && "text-slate-500 line-through";
  return (
    <li className="flex items-start gap-3 py-2 tabular-nums">
      <span className="w-9 shrink-0 pt-0.5 text-[11px] text-slate-600">{waktu}</span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs font-medium text-slate-900", dicoret)}>{nama}{subKategori && <span className="font-normal">, {subKategori}</span>}</p>
        <p className="text-[11px]/relaxed break-words text-slate-600">{[catatan, pencatat, asal === "MAR" && "obat dari MAR", lain && "dicatat di IGD"].filter(Boolean).join(" · ")}</p>
        {batal && <p className="text-[11px]/relaxed break-words text-slate-600">{sebabBatal(batal)}</p>}
      </div>
      <p className="shrink-0 text-right">
        <span className={cn("block text-xs font-semibold", dicoret || (tipe === "intake" ? "text-sky-800" : "text-amber-800"))}>{mL(volume)}</span>
        <span className="text-[11px] text-slate-600">{ARAH[tipe]}</span>
      </p>
      {onBatalkan && !batal && !lain && (
        <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-slate-500 hover:text-rose-700")} onClick={() => onBatalkan(entri)} aria-label={`Batalkan ${nama} ${mL(volume)} pukul ${waktu}`} title="Batalkan catatan">
          <Undo2 aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
