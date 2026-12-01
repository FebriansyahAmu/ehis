"use client";

// Potongan UI Beranda Billing. Kartu tanpa garis, badge bernada, bilah <progress> dan grup tombol
// saring DIPAKAI ULANG dari UI bersama V-Claim (pola yang sama dengan Beranda BPJS & Antrean) —
// diekspor ulang dari satu titik agar modul billing tak tersebar mengimpor jalur BPJS.
// Tambahan lokal: alert galat umum (galat API billing, bukan BPJSError) dengan "Coba lagi".
// Komponen shadcn: Alert · Button.

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/ui/utils";

export { BadgeNada, KARTU, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";

/** Sumber yang tidak dipanggil karena pengguna tak berizin (hindari 403 yang pasti). */
export class GalatIzin extends Error {
  constructor() {
    super("Tanpa izin akses");
    this.name = "GalatIzin";
  }
}

/** Pesan PENDEK dari galat fetch (muat di ubin ringkasan): izin, sesi, server, atau jaringan. */
export function pesanGalat(e: unknown): string {
  if (e instanceof GalatIzin) return e.message;
  if (e instanceof ApiError) {
    if (e.status === 403) return "Tanpa izin akses";
    if (e.status === 401) return "Sesi berakhir, silakan masuk lagi";
    return e.message || `Server menjawab ${e.status}`;
  }
  return "Server tidak terjangkau";
}

export function GalatSederhana({
  judul,
  pesan,
  onUlang,
  className,
}: {
  judul: string;
  pesan: string;
  onUlang?: () => void;
  className?: string;
}) {
  return (
    <Alert role="note" className={cn("rounded-xl border-0 bg-rose-50 p-3 text-rose-900 [&>svg]:size-4", className)}>
      <AlertTriangle aria-hidden="true" />
      <AlertTitle className="text-xs font-semibold">{judul}</AlertTitle>
      <AlertDescription className="text-xs/relaxed text-current">
        <p>{pesan}</p>
        {onUlang && (
          <Button variant="secondary" size="xs" onClick={onUlang} className="mt-1.5 bg-white shadow-xs">
            <RotateCcw aria-hidden="true" />
            Coba lagi
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
