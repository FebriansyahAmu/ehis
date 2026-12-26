import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/ui/utils";

export function PilihanBanyak<T extends string>({ judul, opsi, nilai, onUbah, galat, ket, kolom = "grid-cols-2" }: {
  judul: string;
  opsi: readonly { nilai: T; label: string }[];
  nilai: readonly T[];
  onUbah: (nilai: T[]) => void;
  galat?: string | null;
  ket?: string;
  kolom?: string;
}) {
  const uid = useId();
  const keterangan = galat || ket;
  return (
    <fieldset className="min-w-0" aria-describedby={keterangan ? `${uid}-ket` : undefined}>
      <legend className="mb-1.5 text-xs font-medium">{judul}</legend>
      <div className={cn("grid gap-1.5", kolom)}>
        {opsi.map(({ nilai: v, label }) => (
          <Label
            key={v}
            htmlFor={`${uid}-${v}`}
            className={cn(
              "flex min-h-9 cursor-pointer items-center gap-2 rounded-lg bg-white px-2.5 py-1 text-xs font-medium ring-1 ring-slate-200 ring-inset hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600",
              galat && "ring-rose-300",
            )}
          >
            <Checkbox
              id={`${uid}-${v}`}
              checked={nilai.includes(v)}
              onCheckedChange={(pakai) => onUbah(pakai === true ? [...nilai, v] : nilai.filter((n) => n !== v))}
            />
            <span className="min-w-0 break-words">{label}</span>
          </Label>
        ))}
      </div>
      {keterangan && (
        <p id={`${uid}-ket`} className={cn("mt-1.5 text-[11px]", galat ? "text-rose-700" : "text-muted-foreground")}>{keterangan}</p>
      )}
    </fieldset>
  );
}
