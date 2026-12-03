"use client";

// Bilah simpan lengket di bawah kartu koding (iDRG & INA-CBG): status "belum disimpan" + Batalkan · Simpan ·
// Simpan & grouping. Tanpa perubahan → hanya status. Ctrl/⌘+S ditangani tab pemilik draf.
// • Tanpa `onSimpanGrouping` (grouping belum tersedia / tanpa izin) → hanya Batalkan · Simpan, dan Simpan
//   menjadi tombol utama — bukan tombol utama yang mati permanen.
// • Tombol yang belum bisa dipakai memakai aria-disabled (fokus tidak hilang) dan alasannya ditulis di
//   bawahnya lewat aria-describedby — bukan tombol mati tanpa penjelasan.
// Komponen shadcn: Button · Spinner.

import { useId } from "react";
import { Save, Undo2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

export type ProsesKoding = "simpan" | "simpan_grouping" | null;

export default function BilahSimpan({
  dirty,
  proses,
  labelTersimpan,
  penghalangGrouping,
  onBatalkan,
  onSimpan,
  onSimpanGrouping,
}: {
  dirty: boolean;
  proses: ProsesKoding;
  labelTersimpan: string;
  /** Alasan "Simpan & grouping" belum bisa dipakai (null = bisa). */
  penghalangGrouping: string | null;
  onBatalkan: () => void;
  onSimpan: () => void;
  /** Absen = tombol "Simpan & grouping" tidak ditampilkan. */
  onSimpanGrouping?: () => void;
}) {
  const id = useId();
  const sibuk = proses !== null;
  const bisaGrouping = penghalangGrouping === null;
  const adaGrouping = onSimpanGrouping !== undefined;

  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t px-4 py-2.5 backdrop-blur",
        dirty ? "border-amber-200 bg-amber-50/95" : "border-slate-100 bg-white/95",
      )}
    >
      <span className={cn("flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-[11px]", dirty ? "text-amber-900" : "text-muted-foreground")}>
        <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dirty ? "bg-amber-500" : "bg-emerald-500")} />
        {dirty ? (
          <>
            Perubahan belum disimpan ke E-Klaim
            <kbd className="ml-1 hidden rounded bg-white/80 px-1 text-[10px] text-amber-900 ring-1 ring-amber-200 sm:inline">Ctrl/⌘ S</kbd>
          </>
        ) : (
          labelTersimpan
        )}
      </span>
      {dirty && (
        <span className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => !sibuk && onBatalkan()}
            aria-disabled={sibuk || undefined}
            className="text-amber-950 hover:bg-amber-100 aria-disabled:opacity-50"
          >
            <Undo2 aria-hidden="true" />
            Batalkan
          </Button>
          <Button
            type="button"
            variant={adaGrouping ? "outline" : "default"}
            size="sm"
            onClick={() => !sibuk && onSimpan()}
            aria-disabled={sibuk || undefined}
            className={cn("h-7 text-xs aria-disabled:cursor-wait aria-disabled:opacity-70", adaGrouping && "bg-white")}
          >
            {proses === "simpan" ? <Spinner className="size-3" aria-hidden="true" /> : <Save aria-hidden="true" className="size-3.5" />}
            Simpan
          </Button>
          {adaGrouping && (
            <Button
              type="button"
              size="sm"
              onClick={() => !sibuk && bisaGrouping && onSimpanGrouping?.()}
              aria-disabled={sibuk || !bisaGrouping || undefined}
              aria-describedby={bisaGrouping ? undefined : `${id}-penghalang`}
              className="h-7 text-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
            >
              {proses === "simpan_grouping" ? <Spinner className="size-3" aria-hidden="true" /> : <Zap aria-hidden="true" className="size-3.5" />}
              {proses === "simpan_grouping" ? "Menyimpan & grouping…" : "Simpan & grouping"}
            </Button>
          )}
          {adaGrouping && !bisaGrouping && (
            <span id={`${id}-penghalang`} className="w-full text-right text-[11px] text-amber-900">
              {penghalangGrouping}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
