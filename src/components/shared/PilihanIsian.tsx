import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";

export function PilihanIsian<T extends string>({ judul, opsi, nilai, onUbah, galat, ket, kolom = "grid-cols-2" }: {
  judul: ReactNode;
  opsi: readonly { nilai: T; label: string }[];
  nilai: T | null;
  onUbah: (nilai: T) => void;
  galat?: string | null;
  ket?: string;
  kolom?: string;
}) {
  const uid = useId();
  const keterangan = galat || ket;
  return (
    <fieldset className="min-w-0" aria-describedby={keterangan ? `${uid}-ket` : undefined}>
      <legend className="mb-1.5 text-xs font-medium">{judul}</legend>
      <RadioGroup
        value={nilai ?? ""}
        onValueChange={(v) => onUbah(v as T)}
        aria-invalid={galat ? true : undefined}
        className={cn("gap-1.5", kolom)}
      >
        {opsi.map(({ nilai: v, label }) => (
          <Label
            key={v}
            htmlFor={`${uid}-${v}`}
            className={cn(
              "flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs font-medium ring-1 ring-slate-200 ring-inset hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600",
              galat && "ring-rose-300",
            )}
          >
            <RadioGroupItem id={`${uid}-${v}`} value={v} />
            {label}
          </Label>
        ))}
      </RadioGroup>
      {keterangan && (
        <p id={`${uid}-ket`} className={cn("mt-1.5 text-[11px]", galat ? "text-rose-700" : "text-muted-foreground")}>{keterangan}</p>
      )}
    </fieldset>
  );
}
