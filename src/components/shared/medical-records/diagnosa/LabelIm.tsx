// Label "IM" untuk kode dari katalog IM Kemenkes (ICD-10 IM / ICD-9-CM IM, dasar koding iDRG).
// Kode WHO tidak berlabel. Nada mengikuti master ICD: diagnosis IM = teal, prosedur IM = orange;
// makna tetap tertulis ("IM") + title untuk penjelasan, warna hanya penegas.

import { cn } from "@/lib/ui/utils";
import type { KodeSistem } from "@/lib/schemas/diagnosa/diagnosa";

export type { KodeSistem };

const NADA = {
  dx: "bg-teal-50 text-teal-700 ring-teal-200",
  px: "bg-orange-50 text-orange-700 ring-orange-200",
} as const;

export default function LabelIm({
  sistem, jenis, className,
}: {
  sistem?: KodeSistem;
  /** dx = diagnosis (ICD-10 IM) · px = prosedur (ICD-9-CM IM) */
  jenis: "dx" | "px";
  className?: string;
}) {
  if (sistem !== "IM") return null;
  return (
    <span
      title={jenis === "dx" ? "ICD-10 IM (Kemenkes) — dasar koding iDRG" : "ICD-9-CM IM (Kemenkes) — dasar koding iDRG"}
      className={cn(
        "inline-flex shrink-0 items-center rounded px-1 py-px text-[9px] leading-none font-bold ring-1 ring-inset",
        NADA[jenis],
        className,
      )}
    >
      IM
    </span>
  );
}
