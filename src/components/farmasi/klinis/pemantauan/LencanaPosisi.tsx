import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { posisiNilai, type PosisiNilai } from "@/lib/farmasi/klinis/aturan";
import type { ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import { cn } from "@/lib/ui/utils";

const POSISI: Record<PosisiNilai, { label: string; warna: string; Ikon: typeof Check }> = {
  "di bawah": { label: "Di bawah target", warna: "text-amber-900", Ikon: ArrowDown },
  "dalam target": { label: "Dalam target", warna: "text-emerald-800", Ikon: Check },
  "di atas": { label: "Di atas target", warna: "text-amber-900", Ikon: ArrowUp },
};

export function LencanaPosisi({ nilai, parameter }: { nilai: string; parameter: ParameterPantau }) {
  const posisi = posisiNilai(nilai, parameter);
  if (!posisi) return null;
  const { label, warna, Ikon } = POSISI[posisi];
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium", warna)}>
      <Ikon aria-hidden="true" className="size-3" />
      {label}
    </span>
  );
}
