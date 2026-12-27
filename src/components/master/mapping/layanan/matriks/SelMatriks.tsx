import { Checkbox } from "@/components/ui/checkbox";
import { keadaan, type HitunganSel } from "@/lib/master/layananUnit/peta";
import { cn } from "@/lib/ui/utils";

export const CENTANG = { semua: true, sebagian: "indeterminate", kosong: false } as const;

export const KOLOM_JUDUL = 0;
export const KOLOM_BARIS = 1;
export const kolomRuang = (urutan: number): number => urutan + 2;

interface Props {
  hitungan: HitunganSel;
  label: string;
  kolom: number;
  onBalik?: () => void;
  className?: string;
}

export function SelMatriks({ hitungan, label, kolom, onBalik, className }: Props) {
  if (hitungan.total === 0) {
    return (
      <span className="text-slate-300">
        <span aria-hidden="true">–</span>
        <span className="sr-only">Tidak berlaku</span>
      </span>
    );
  }
  return (
    <Checkbox
      checked={CENTANG[keadaan(hitungan)]}
      onCheckedChange={onBalik}
      aria-label={label}
      aria-readonly={!onBalik || undefined}
      tabIndex={-1}
      data-kolom={kolom}
      className={cn(
        "border-slate-400 bg-white align-middle shadow-none before:absolute before:inset-0",
        onBalik ? "before:cursor-pointer" : "cursor-default",
        className,
      )}
    />
  );
}
