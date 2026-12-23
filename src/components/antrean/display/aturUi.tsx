"use client";

import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-xs font-semibold">
        {judul}
      </h3>
      {children}
    </section>
  );
}

export function Pilihan({ label, ket, children }: { label: string; ket?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <p className="text-xs font-medium">{label}</p>
      {children}
      {ket && <p className="text-xs text-muted-foreground">{ket}</p>}
    </div>
  );
}

interface SakelarProps {
  label: string;
  ket?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}

export function Sakelar({ label, ket, checked, disabled, onChange }: SakelarProps) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-xs">
          {label}
        </Label>
        {ket && (
          <p id={`${id}-ket`} className="mt-1 text-xs text-muted-foreground">
            {ket}
          </p>
        )}
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-describedby={ket ? `${id}-ket` : undefined}
      />
    </div>
  );
}
