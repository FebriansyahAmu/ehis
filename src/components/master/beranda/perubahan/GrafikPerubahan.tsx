import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TitikPerubahan } from "@/lib/master/beranda/perubahan";
import { cn } from "@/lib/ui/utils";
import { angka, labelPeriode, labelPeriodePendek } from "../labelMaster";
import { sebutPerubahan, SERI } from "./seriPerubahan";

const MAKS_LABEL = 12;
const JARAK_LABEL = 5;

export function GrafikPerubahan({ titik, terpilih, onPilih }: {
  titik: readonly TitikPerubahan[];
  terpilih: string;
  onPilih: (periode: string) => void;
}) {
  const puncak = Math.max(1, ...titik.map(({ total }) => total));
  const jarang = titik.length > MAKS_LABEL;

  return (
    <TooltipProvider delayDuration={100}>
      <RadioGroup value={terpilih} onValueChange={onPilih} aria-label="Pilih periode" className="flex h-44 items-stretch gap-0.5 @lg:gap-1">
        {titik.map((t, i) => {
          const aktif = t.periode === terpilih;
          const tinggi = `max(${(t.total / puncak) * 100}%, ${t.total > 0 ? 4 : 0}px)`;
          const berlabel = !jarang || (titik.length - 1 - i) % JARAK_LABEL === 0;
          return (
            <Tooltip key={t.periode}>
              <TooltipTrigger asChild>
                <label
                  className={cn(
                    "relative flex min-w-0 flex-1 cursor-pointer flex-col rounded-md px-px transition-colors hover:bg-slate-100 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                    aktif && "bg-emerald-50 hover:bg-emerald-50",
                  )}
                >
                  <RadioGroupItem
                    value={t.periode}
                    aria-label={`${labelPeriode(t.periode)}: ${sebutPerubahan(t)}`}
                    className="absolute inset-0 z-10 size-full cursor-pointer rounded-md opacity-0"
                  />
                  <span aria-hidden="true" className="relative mt-5 flex-1 border-b border-slate-200">
                    <span className="absolute inset-x-0 bottom-0 mx-auto flex max-w-8 flex-col-reverse gap-px overflow-hidden rounded-t-sm" style={{ height: tinggi }}>
                      {SERI.filter(({ kunci }) => t[kunci] > 0).map(({ kunci, warna }) => (
                        <span key={kunci} className={cn("min-h-px", warna)} style={{ flexGrow: t[kunci] }} />
                      ))}
                    </span>
                    {!jarang && t.total > 0 && (
                      <span className="absolute inset-x-0 text-center text-[10px]/4 font-medium text-slate-700 tabular-nums" style={{ bottom: tinggi }}>
                        {angka(t.total)}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" className={cn("relative h-5 text-[10px]/5 text-muted-foreground tabular-nums", aktif && "font-semibold text-emerald-800")}>
                    {berlabel && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{labelPeriodePendek(t.periode)}</span>}
                  </span>
                </label>
              </TooltipTrigger>
              <TooltipContent className="tabular-nums">
                <p className="font-semibold">{labelPeriode(t.periode)}</p>
                <p>{sebutPerubahan(t)}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </RadioGroup>
    </TooltipProvider>
  );
}
