import type { ReactNode } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";

export interface OpsiChip {
  nilai: string;
  label: string;
  ket?: string;
}

interface Props {
  id: string;
  judul: string;
  opsi: readonly OpsiChip[];
  nilai: string;
  onUbah: (nilai: string) => void;
  galat?: string;
  ket?: string;
  aksi?: ReactNode;
  className?: string;
}

export function PilihanChip({ id, judul, opsi, nilai, onUbah, galat, ket, aksi, className }: Props) {
  const keterangan = galat || ket;
  return (
    <div data-medan={id} className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center justify-between gap-2">
        <span id={`${id}-judul`} className="text-xs font-medium text-slate-800">{judul}</span>
        {aksi}
      </div>
      <RadioGroup
        value={nilai}
        onValueChange={onUbah}
        aria-labelledby={`${id}-judul`}
        aria-invalid={galat ? true : undefined}
        aria-describedby={keterangan ? `${id}-ket` : undefined}
        className={cn("flex flex-wrap gap-1.5", className)}
      >
        {opsi.map(({ nilai: v, label, ket: arti }) => (
          <RadioGroupPrimitive.Item
            key={v}
            value={v}
            className={cn(
              SENTUH,
              "inline-flex h-7 items-center justify-center gap-1 rounded-md bg-white px-2 text-xs text-slate-700 tabular-nums ring-1 ring-slate-200 transition-colors outline-none ring-inset hover:bg-slate-50",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              "data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-950 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-600",
              galat && "ring-rose-300",
            )}
          >
            <span className="font-semibold">{label}</span>
            {arti && <span className="text-[11px]">{arti}</span>}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroup>
      {keterangan && <p id={`${id}-ket`} className={cn("mt-1 text-[11px]", galat ? "text-rose-700" : "text-slate-600")}>{keterangan}</p>}
    </div>
  );
}
