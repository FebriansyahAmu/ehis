"use client";

import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { KELOMPOK, type KelompokPasien } from "@/lib/antrean/loketAntrean";

/** Pasien baru mana yang nomornya dibagikan anjungan ke loket-loket satu pos. */
export function PilihKelompok({ nilai, onGanti }: { nilai: readonly KelompokPasien[]; onGanti: (k: KelompokPasien) => void }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span id={id} className="text-muted-foreground">
        Pasien baru dari anjungan
      </span>
      {KELOMPOK.map((k) => (
        <label key={k} className="flex cursor-pointer items-center gap-1.5 py-0.5">
          <Checkbox checked={nilai.includes(k)} onCheckedChange={() => onGanti(k)} />
          {k}
        </label>
      ))}
    </div>
  );
}
