"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";
import { usePapan, type Tata } from "./konteks";

interface Props {
  id: string;
  label: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  tata: Tata;
  ket?: ReactNode;
  galat?: string;
  contoh?: string;
  /** Isian pertama di layar: langsung siap diketik. */
  pertama?: boolean;
  samping?: ReactNode;
  className?: string;
}

/** Isian besar untuk layar sentuh. Keyboard bawaan perangkat ditahan karena papan ketik sudah tampil. */
export function IsianKiosk({ id, label, nilai, onUbah, tata, ket, galat, contoh, pertama, samping, className }: Props) {
  const { fokus } = usePapan();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pertama) ref.current?.focus({ preventScroll: true });
  }, [pertama]);

  return (
    <Field data-invalid={galat ? true : undefined} className="gap-2">
      <FieldLabel htmlFor={id} className="text-base font-medium">{label}</FieldLabel>
      <div className="flex gap-3">
        <Input
          ref={ref}
          id={id}
          name={id}
          value={nilai}
          placeholder={contoh}
          onChange={(e) => onUbah(e.currentTarget.value)}
          onFocus={(e) => {
            fokus(e.currentTarget, tata);
            e.currentTarget.scrollIntoView({ block: "nearest" });
          }}
          inputMode="none"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize={tata === "angka" ? "off" : "characters"}
          spellCheck={false}
          aria-invalid={galat ? true : false}
          aria-describedby={galat ? `${id}-galat` : ket ? `${id}-ket` : undefined}
          className={cn("h-14 min-w-0 flex-1 scroll-my-12 rounded-xl bg-background px-4 text-xl tabular-nums placeholder:text-muted-foreground/60 md:text-xl", className)}
        />
        {samping}
      </div>
      {galat && <FieldError id={`${id}-galat`} className="text-base">{galat}</FieldError>}
      {ket && !galat && <FieldDescription id={`${id}-ket`} className="text-base">{ket}</FieldDescription>}
    </Field>
  );
}

/** Pindahkan fokus ke isian pertama yang salah sesudah pengiriman ditolak. */
export function fokusGalat(galat: Partial<Record<string, string>>, urutan: readonly string[]) {
  const id = urutan.find((k) => galat[k]);
  if (id) document.getElementById(id)?.focus();
}
