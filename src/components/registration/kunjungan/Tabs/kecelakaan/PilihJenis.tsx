import { Car, Check, HardHat, TriangleAlert, type LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import type { JenisKecelakaan } from "./kecelakaanTypes";

const JENIS: readonly { v: JenisKecelakaan; label: string; ket: string; dasar: string; ikon: LucideIcon; nada: "amber" | "emerald" | "slate" }[] = [
  { v: "kll", label: "Lalu lintas", ket: "Kendaraan di jalan", dasar: "Jasa Raharja", ikon: Car, nada: "amber" },
  { v: "kerja", label: "Kecelakaan kerja", ket: "Saat / akibat bekerja", dasar: "BPJS Ketenagakerjaan", ikon: HardHat, nada: "emerald" },
  { v: "lainnya", label: "Lainnya", ket: "Jatuh, luka bakar, dll.", dasar: "Penjamin kunjungan", ikon: TriangleAlert, nada: "slate" },
];

const JENIS_TERPILIH = {
  amber: "data-[state=checked]:bg-amber-50 data-[state=checked]:ring-amber-400",
  emerald: "data-[state=checked]:bg-emerald-50 data-[state=checked]:ring-emerald-500",
  slate: "data-[state=checked]:bg-slate-100 data-[state=checked]:ring-slate-400",
} as const;

const JENIS_IKON = {
  amber: "bg-amber-100 text-amber-800",
  emerald: "bg-emerald-100 text-emerald-800",
  slate: "bg-slate-200 text-slate-700",
} as const;

export function PilihJenis({ id, value, onChange }: { id: string; value: JenisKecelakaan; onChange: (v: JenisKecelakaan) => void }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend id={`${id}-legend`} className="mb-2 text-[11px] font-medium text-slate-600">Jenis kecelakaan</legend>
      <RadioGroup
        value={value}
        onValueChange={(v) => onChange(v as JenisKecelakaan)}
        aria-labelledby={`${id}-legend`}
        className="grid gap-2 @lg:grid-cols-3"
      >
        {JENIS.map((j) => {
          const Ikon = j.ikon;
          return (
            <RadioGroupPrimitive.Item
              key={j.v}
              value={j.v}
              className={cn(
                "group/j flex items-start gap-2.5 rounded-xl bg-white p-3 text-left shadow-xs ring-1 ring-slate-200 outline-none transition-colors ring-inset",
                "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-600 data-[state=checked]:ring-2",
                JENIS_TERPILIH[j.nada],
              )}
            >
              <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-lg [&_svg]:size-4", JENIS_IKON[j.nada])}>
                <Ikon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">{j.label}</span>
                <span className="block text-[11px] text-muted-foreground">{j.ket}</span>
                <span className="mt-1 block text-[11px] font-medium text-slate-700">Penjamin: {j.dasar}</span>
              </span>
              <Check aria-hidden="true" className="size-4 shrink-0 text-emerald-700 opacity-0 group-data-[state=checked]/j:opacity-100" />
            </RadioGroupPrimitive.Item>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}
