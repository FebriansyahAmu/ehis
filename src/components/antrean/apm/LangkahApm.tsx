"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPoli } from "@/lib/antrean/onsiteMock";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import { cn } from "@/lib/ui/utils";
import { langkahLayar, type ApmState, type NamaLayar } from "./apmState";

/** Penunjuk langkah. Langkah yang sudah lewat (atau terisi otomatis) menampilkan isinya dan bisa ditekan untuk mengubahnya. */
export function LangkahApm({ state, onKe }: { state: ApmState; onKe: (layar: NamaLayar) => void }) {
  const langkah = langkahLayar(state);
  if (langkah.length === 0) return null;
  const kini = langkah.findIndex((l) => l.layar.includes(state.layar));
  const isi: Record<string, string | undefined> = {
    "Data pasien": state.pasien ? namaTersamar(state.pasien.nama) : undefined,
    Poliklinik: getPoli(state.rencana?.poliKode ?? "")?.nama,
    "Kode booking": state.booking?.kodebooking,
  };

  return (
    <nav aria-label="Langkah pendaftaran" className="shrink-0 border-b border-border bg-background px-6 py-2">
      <ol className="mx-auto flex max-w-5xl gap-2">
        {langkah.map((l, i) => {
          const lewat = i < kini;
          const aktif = i === kini;
          const badan = (
            <>
              <span
                aria-hidden
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-sm font-semibold tabular-nums",
                  lewat && "border-primary/30 bg-primary/10 text-primary",
                  aktif && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {lewat ? <Check className="size-4" /> : i + 1}
              </span>
              <span className={cn("min-w-0 text-left leading-tight", !aktif && "@max-2xl:sr-only")}>
                <span className={cn("block truncate text-base", aktif ? "font-semibold" : "font-normal")}>{l.label}</span>
                {lewat && isi[l.label] && <span className="block truncate text-sm font-normal text-muted-foreground">{isi[l.label]}</span>}
              </span>
            </>
          );
          const kelas = "flex h-14 w-full min-w-0 items-center justify-start gap-3 rounded-xl px-3";
          return (
            <li key={l.label} aria-current={aktif ? "step" : undefined} className={cn("min-w-0 flex-1", !aktif && "@max-2xl:flex-none")}>
              {lewat ? (
                // Layar terakhir di tiap langkah = tempat mengubah pilihannya.
                <Button variant="ghost" className={kelas} onClick={() => onKe(l.layar[l.layar.length - 1])}>
                  <span className="sr-only">Ubah</span>
                  {badan}
                </Button>
              ) : (
                <div className={cn(kelas, !aktif && "text-muted-foreground")}>{badan}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
