import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { hitungNaranjo, JAWABAN_NARANJO, NARANJO, type IsianNaranjo, type JawabanNaranjo } from "@/lib/farmasi/klinis/naranjo";

export function SkalaNaranjo({ nilai, onUbah }: { nilai: IsianNaranjo; onUbah: (nilai: IsianNaranjo) => void }) {
  const uid = useId();
  const hasil = hitungNaranjo(nilai);

  return (
    <Collapsible className="rounded-lg bg-slate-50 ring-1 ring-slate-200 ring-inset">
      <CollapsibleTrigger className="group flex min-h-9 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1">Skala Naranjo (opsional)</span>
        <span role="status" className="text-[11px] font-normal text-slate-600 tabular-nums">
          {hasil ? `Skor ${hasil.skor}, ${hasil.tafsir.toLowerCase()}, ${hasil.terjawab} dari ${NARANJO.length} terjawab` : "Belum dinilai"}
        </span>
        <ChevronDown aria-hidden="true" className="size-3.5 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="divide-y divide-slate-200 border-t border-slate-200 px-3">
          {NARANJO.map(({ kode, tanya }, i) => (
            <li key={kode} className="flex flex-col gap-1.5 py-2 @xl:flex-row @xl:items-center @xl:gap-4">
              <span id={`${uid}-${kode}`} className="min-w-0 flex-1 text-xs text-slate-800">{i + 1}. {tanya}</span>
              <RadioGroup
                aria-labelledby={`${uid}-${kode}`}
                value={nilai[kode] ?? ""}
                onValueChange={(v) => onUbah({ ...nilai, [kode]: v as JawabanNaranjo })}
                className="flex shrink-0 gap-3"
              >
                {JAWABAN_NARANJO.map((jawab) => (
                  <Label key={jawab} htmlFor={`${uid}-${kode}-${jawab}`} className="flex min-h-8 cursor-pointer items-center gap-1.5 text-xs font-normal">
                    <RadioGroupItem id={`${uid}-${kode}-${jawab}`} value={jawab} />
                    {jawab}
                  </Label>
                ))}
              </RadioGroup>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
