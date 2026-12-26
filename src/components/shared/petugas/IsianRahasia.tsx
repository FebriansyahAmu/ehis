import type { KeyboardEvent, ReactNode } from "react";
import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { PIN_PANJANG } from "@/lib/auth/pin";
import { cn } from "@/lib/ui/utils";

export function IsianRahasia({ id, label, jenis, nilai, galat, ket, onUbah, onEnter, children }: {
  id: string;
  label: string;
  jenis: "pin" | "sandi";
  nilai: string;
  galat?: string | null;
  ket?: ReactNode;
  onUbah: (nilai: string) => void;
  onEnter?: () => void;
  children?: ReactNode;
}) {
  const pin = jenis === "pin";
  const tekan = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || !onEnter) return;
    e.preventDefault();
    onEnter();
  };
  return (
    <Medan id={id} label={label} galat={galat} ket={ket}>
      {(atribut) => (
        <span className="flex gap-1.5">
          <Input
            {...atribut}
            type="password"
            autoComplete="new-password"
            inputMode={pin ? "numeric" : undefined}
            maxLength={pin ? PIN_PANJANG : 200}
            value={nilai}
            onChange={(e) => onUbah(pin ? e.target.value.replace(/\D/g, "") : e.target.value)}
            onKeyDown={tekan}
            className={cn("h-8 bg-white text-xs md:text-xs", pin && "tracking-[0.3em] tabular-nums")}
          />
          {children}
        </span>
      )}
    </Medan>
  );
}
