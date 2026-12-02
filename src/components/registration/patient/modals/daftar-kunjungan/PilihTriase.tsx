"use client";

// Triase IGD P1–P4 — kartu radio berwarna (titik warna + kode + nama, warna bukan satu-satunya
// penanda). Opsional: boleh dikosongkan, perawat IGD menentukan saat penilaian triase.

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import { TRIASE_OPTS, type TriaseLevel } from "./config";

export function PilihTriase({
  id, value, onChange,
}: {
  id: string;
  value: TriaseLevel | null;
  onChange: (v: TriaseLevel | null) => void;
}) {
  const idLegend = `${id}-legend`;
  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-1.5">
      <legend id={idLegend} className="mb-1 text-[11px] font-medium text-slate-600">
        Level triase <span className="font-normal text-muted-foreground">(opsional)</span>
      </legend>
      <RadioGroup
        value={value ? String(value) : ""}
        onValueChange={(v) => onChange(Number(v) as TriaseLevel)}
        aria-labelledby={idLegend}
        aria-describedby={`${id}-hint`}
        className="grid grid-cols-2 gap-2 @md:grid-cols-4"
      >
        {TRIASE_OPTS.map((t) => (
          <RadioGroupPrimitive.Item
            key={t.value}
            value={String(t.value)}
            className={cn(
              "group/tri flex min-w-0 items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-left ring-1 ring-slate-200 ring-inset transition-colors",
              "hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
              "data-[state=checked]:ring-2",
              t.pilih,
            )}
          >
            <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", t.titik)} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-none tabular-nums">{t.kode}</span>
              <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground group-data-[state=checked]/tri:text-current">
                {t.nama}
              </span>
            </span>
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroup>
      <div className="flex flex-wrap items-center gap-x-2">
        <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
          {value ? "Triase awal loket — perawat IGD dapat menilai ulang." : "Boleh dikosongkan — perawat IGD menentukan saat penilaian."}
        </p>
        {value && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => onChange(null)}
            className="h-6 px-0 text-[11px] font-normal text-muted-foreground hover:text-foreground"
          >
            Kosongkan triase
          </Button>
        )}
      </div>
    </fieldset>
  );
}
