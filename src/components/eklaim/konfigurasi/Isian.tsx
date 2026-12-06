// Kerangka satu isian halaman Konfigurasi E-Klaim — pola "validasi sesudah interaksi": hint DI ATAS input (tidak
// tertutup papan ketik/autocomplete), galat bertanda ikon + teks "Galat:" untuk pembaca layar, dan id galat masuk
// `aria-describedby` hanya selama galat tampil.

import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Label } from "@/components/ui/label";

/**
 * Kerangka isian: label (+ lencana) → hint DI ATAS input → input → galat. `described` = id hint, ditambah id galat
 * hanya saat galat tampil.
 */
export function Isian({
  idInput,
  label,
  ikon,
  lencana,
  hint,
  status,
  galat,
  children,
}: {
  idInput: string;
  label: string;
  ikon?: ReactNode;
  lencana?: ReactNode;
  hint: string;
  status?: ReactNode;
  galat?: string;
  children: (described: string) => ReactNode;
}) {
  const idHint = `${idInput}-hint`;
  const idGalat = `${idInput}-galat`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {ikon}
        <Label htmlFor={idInput} className="text-xs font-medium">
          {label}
        </Label>
        {lencana}
      </div>
      {status}
      <p id={idHint} className="text-[11px] text-muted-foreground">
        {hint}
      </p>
      {children(galat ? `${idHint} ${idGalat}` : idHint)}
      {galat && (
        <p id={idGalat} className="flex items-start gap-1 text-[11px] font-medium text-rose-700">
          <CircleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span>
            <span className="sr-only">Galat: </span>
            {galat}
          </span>
        </p>
      )}
    </div>
  );
}
