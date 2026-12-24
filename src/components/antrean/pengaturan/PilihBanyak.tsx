import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export interface OpsiBanyak<T extends string> {
  nilai: T;
  label: string;
}

export function PilihBanyak<T extends string>({
  label,
  opsi,
  dipilih,
  terkunci = false,
  onGanti,
}: {
  label: string;
  opsi: readonly OpsiBanyak<T>[];
  dipilih: readonly T[];
  terkunci?: boolean;
  onGanti: (nilai: T, pakai: boolean) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span id={id} className="text-muted-foreground">
        {label}
      </span>
      {opsi.map(({ nilai, label: nama }) => (
        <label key={nilai} className="flex cursor-pointer items-center gap-1.5 py-0.5 has-disabled:cursor-default">
          <Checkbox
            checked={dipilih.includes(nilai)}
            disabled={terkunci}
            onCheckedChange={(pakai) => onGanti(nilai, pakai === true)}
          />
          {nama}
        </label>
      ))}
    </div>
  );
}
