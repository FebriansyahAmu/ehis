// Kepala kartu bersama halaman Konfigurasi E-Klaim: ubin ikon bernada + judul (h2 yang bisa difokus lewat skrip —
// tujuan "lompat" dari panel Kesiapan) + lencana + keterangan + aksi di kanan. Plus kelas sorotan singkat untuk
// kartu tujuan lompatan.

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui/utils";

const NADA_IKON = {
  teal: "bg-teal-50 text-teal-700",
  sky: "bg-sky-50 text-sky-700",
  amber: "bg-amber-50 text-amber-700",
  emerald: "bg-emerald-50 text-emerald-700",
  rose: "bg-rose-50 text-rose-700",
  slate: "bg-slate-100 text-slate-600",
} as const;

export type NadaIkon = keyof typeof NADA_IKON;

/** Id bagian halaman (tujuan lompatan panel Kesiapan). */
export const BAGIAN = {
  koneksi: "konfigurasi-koneksi",
  kodeTarif: "konfigurasi-kode-tarif",
  server: "konfigurasi-server",
  bulan: "konfigurasi-bulan",
  hcu: "konfigurasi-hcu",
} as const;

/** Cincin sorotan sementara pada kartu tujuan lompatan (penanda visual saja — fokus tetap dipindah). */
export const SOROT = "ring-2 ring-teal-500/45 ring-offset-2 ring-offset-slate-50";

export function KepalaKartu({
  idJudul,
  ikon: Ikon,
  nada,
  judul,
  lencana,
  ket,
  aksi,
}: {
  idJudul: string;
  ikon: LucideIcon;
  nada: NadaIkon;
  judul: string;
  lencana?: ReactNode;
  ket?: ReactNode;
  aksi?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start gap-x-3 gap-y-2">
      <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", NADA_IKON[nada])}>
        <Ikon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2
            id={idJudul}
            tabIndex={-1}
            className="text-sm font-semibold decoration-teal-500 decoration-2 underline-offset-4 outline-none focus-visible:underline"
          >
            {judul}
          </h2>
          {lencana}
        </div>
        {ket && <p className="mt-0.5 text-xs text-muted-foreground">{ket}</p>}
      </div>
      {aksi}
    </header>
  );
}
