"use client";

// Galat MUAT data (fetch API) yang dipakai lintas modul dashboard (Beranda Billing, Inventory, …):
// pesan PENDEK yang muat di ubin ringkasan + alert rose dengan tombol "Coba lagi".
// Untuk galat web service BPJS pakai GalatVClaim (bpjs/shared/vclaimUi) — itu memetakan kode BPJS.
// Komponen shadcn: Alert · Button.

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { bacaPenolakan } from "@/lib/akses/penolakan";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/ui/utils";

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
    if (e.status === 403) return bacaPenolakan(e.details) ? e.message : "Tanpa izin akses";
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
