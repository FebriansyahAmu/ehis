import { useId } from "react";
import { FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";

const UKURAN = {
  kiosk: {
    judul: "mb-3 data-[variant=label]:text-base",
    opsi: "h-14 gap-3 rounded-xl px-4 text-base",
    ket: "text-sm",
  },
  meja: {
    judul: "mb-1.5 data-[variant=label]:text-xs",
    opsi: "h-8 gap-2 rounded-lg px-2.5 text-xs pointer-coarse:h-11",
    ket: "text-xs",
  },
} as const;

export type UkuranAturan = keyof typeof UKURAN;

interface Props<T extends string | number> {
  ukuran: UkuranAturan;
  judul: string;
  ket?: string;
  nilai: T;
  pilihan: readonly { nilai: T; label: string }[];
  onUbah: (nilai: T) => void;
}

export function PilihanMesin<T extends string | number>({ ukuran, judul, ket, nilai, pilihan, onUbah }: Props<T>) {
  const id = useId();
  const kelas = UKURAN[ukuran];
  return (
    <FieldSet className="gap-0">
      <FieldLegend variant="label" className={kelas.judul}>
        {judul}
      </FieldLegend>
      <RadioGroup
        value={String(nilai)}
        onValueChange={(v) => {
          const dipilih = pilihan.find((p) => String(p.nilai) === v);
          if (dipilih) onUbah(dipilih.nilai);
        }}
        aria-describedby={ket ? `${id}-ket` : undefined}
        className="auto-cols-fr grid-flow-col gap-2"
      >
        {pilihan.map((p) => (
          <FieldLabel
            key={p.nilai}
            htmlFor={`${id}-${p.nilai}`}
            className={cn("w-full items-center border border-border", kelas.opsi)}
          >
            <RadioGroupItem id={`${id}-${p.nilai}`} value={String(p.nilai)} />
            {p.label}
          </FieldLabel>
        ))}
      </RadioGroup>
      {ket && (
        <FieldDescription id={`${id}-ket`} className={cn("mt-2", kelas.ket)}>
          {ket}
        </FieldDescription>
      )}
    </FieldSet>
  );
}
