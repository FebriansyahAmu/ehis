"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { FieldLabel } from "@/components/ui/field";
import { RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";

interface Props {
  id: string;
  nilai: string;
  judul: string;
  ket?: ReactNode;
  ikon?: LucideIcon;
  /** Keterangan pendek di sisi kanan, mis. sisa kuota. */
  kanan?: ReactNode;
  nonaktif?: boolean;
}

/** Pilihan seukuran jari; seluruh kartu bisa ditekan. Dipakai di dalam `RadioGroup`. */
export function KartuRadio({ id, nilai, judul, ket, ikon: Ikon, kanan, nonaktif }: Props) {
  return (
    <FieldLabel
      htmlFor={id}
      className={cn(
        "min-h-17 w-full items-center gap-3 rounded-2xl border border-border bg-background px-4 py-2.5 text-base font-normal shadow-xs transition-colors",
        "has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary",
        nonaktif && "bg-muted text-muted-foreground shadow-none",
      )}
    >
      {Ikon && <Ikon className={cn("size-6 shrink-0", nonaktif ? "text-muted-foreground" : "text-primary")} aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-snug font-semibold text-pretty">{judul}</span>
        {ket && <span className="block leading-snug text-muted-foreground tabular-nums">{ket}</span>}
      </span>
      {kanan}
      <RadioGroupItem id={id} value={nilai} disabled={nonaktif} className="size-6 bg-background [&_svg]:size-3" />
    </FieldLabel>
  );
}
