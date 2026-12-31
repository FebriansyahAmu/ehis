import { useId } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PRIORITAS, TINGKAT_PRIORITAS, type Prioritas } from "@/lib/intensif/kriteria/penilaian";
import { cn } from "@/lib/ui/utils";

export function PilihPrioritas({ nilai, onUbah, galat }: { nilai: Prioritas | null; onUbah: (prioritas: Prioritas) => void; galat?: string }) {
  const uid = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={galat ? `${uid}-galat` : undefined}>
      <legend className="mb-1.5 text-xs font-medium">Prioritas</legend>
      <RadioGroup
        value={nilai === null ? "" : String(nilai)}
        onValueChange={(v) => {
          const tingkat = TINGKAT_PRIORITAS.find((t) => String(t) === v);
          if (tingkat) onUbah(tingkat);
        }}
        aria-invalid={galat ? true : undefined}
        className="gap-1.5"
      >
        {TINGKAT_PRIORITAS.map((tingkat) => (
          <Label
            key={tingkat}
            htmlFor={`${uid}-${tingkat}`}
            className={cn(
              "flex cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-xs font-medium ring-1 ring-slate-200 ring-inset hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600",
              galat && "ring-rose-300",
            )}
          >
            <RadioGroupItem id={`${uid}-${tingkat}`} value={String(tingkat)} />
            <span className="min-w-0">
              <span className="block">{tingkat}. {PRIORITAS[tingkat].label}</span>
              <span className="mt-0.5 block text-[11px]/relaxed font-normal text-slate-600">{PRIORITAS[tingkat].arti}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
      {galat && <p id={`${uid}-galat`} className="mt-1.5 text-[11px] text-rose-700">{galat}</p>}
    </fieldset>
  );
}
