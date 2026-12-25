import { Check, type LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { buttonVariants } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";

export interface OpsiTombol<T extends string> {
  nilai: T;
  label: string;
  ikon?: LucideIcon;
}

export function PilihanTombol<T extends string>({
  id, judul, nilai, opsi, galat, onPilih,
}: {
  id: string;
  judul: string;
  nilai: T | "";
  opsi: readonly OpsiTombol<T>[];
  galat?: string;
  onPilih: (nilai: T) => void;
}) {
  return (
    <FieldSet className="min-w-0 gap-1.5">
      <FieldLegend variant="label" id={`${id}-judul`} className="mb-1.5 data-[variant=label]:text-xs">
        {judul}
      </FieldLegend>
      <RadioGroup
        id={id}
        value={nilai}
        onValueChange={(v) => {
          const dipilih = opsi.find((o) => o.nilai === v);
          if (dipilih) onPilih(dipilih.nilai);
        }}
        aria-labelledby={`${id}-judul`}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        className="flex flex-wrap gap-1.5 pointer-coarse:gap-3"
      >
        {opsi.map(({ nilai: v, label, ikon: Ikon }) => (
          <RadioGroupPrimitive.Item
            key={v}
            value={v}
            className={cn(
              buttonVariants({ variant: "secondary", size: "xs" }),
              "group/opsi relative h-8 gap-1.5 bg-slate-100 px-2.5 text-slate-700 hover:bg-slate-200/70 pointer-coarse:h-11",
              "data-[state=checked]:bg-amber-50 data-[state=checked]:text-amber-950 data-[state=checked]:ring-1 data-[state=checked]:ring-amber-500",
              galat && "ring-1 ring-rose-300",
            )}
          >
            {Ikon && <Ikon aria-hidden="true" className="size-3.5" />}
            {label}
            <Check aria-hidden="true" className="hidden size-3 group-data-[state=checked]/opsi:block" />
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroup>
      {galat && (
        <FieldError id={`${id}-galat`} role="note" className="text-[11px] text-rose-700">
          {galat}
        </FieldError>
      )}
    </FieldSet>
  );
}
