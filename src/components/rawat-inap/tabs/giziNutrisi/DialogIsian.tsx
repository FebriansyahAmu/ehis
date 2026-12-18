"use client";

// Kerangka Dialog form tab Gizi (shadcn Dialog): kepala tetap, isi bergulir, kaki tetap.
// Penjaga perubahan: menutup saat isian berubah (Esc, klik luar, tombol X/Batal) TIDAK langsung
// membuang — kaki berganti jadi konfirmasi; fokus ke tombol aman "Lanjut mengisi".

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

export function DialogIsian({
  open, onOpenChange, judul, ket, berubah, sibuk, labelSimpan, onSimpan, galat, children, lebar = "sm:max-w-3xl",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  judul: string;
  ket?: ReactNode;
  berubah: boolean;
  sibuk: boolean;
  labelSimpan: string;
  onSimpan: () => void;
  /** Ringkasan galat (sudah dirender) — tampil di kaki dialog. */
  galat?: ReactNode;
  children: ReactNode;
  lebar?: string;
}) {
  const [konfirmasi, setKonfirmasi] = useState(false);
  const lanjutRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (!open) setKonfirmasi(false); }, [open]);
  useEffect(() => { if (konfirmasi) lanjutRef.current?.focus(); }, [konfirmasi]);

  function minta(v: boolean) {
    if (v) return onOpenChange(true);
    if (sibuk) return;
    if (berubah) { setKonfirmasi(true); return; }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={minta}>
      <DialogContent
        data-accent="emerald"
        className={cn("flex max-h-[min(92dvh,52rem)] flex-col gap-0 overflow-hidden p-0 overscroll-contain", lebar)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !sibuk && !konfirmasi) { e.preventDefault(); onSimpan(); }
        }}
      >
        <DialogHeader className="border-b border-slate-100 px-5 py-3.5 text-left">
          <DialogTitle className="text-base">{judul}</DialogTitle>
          {ket && <DialogDescription className="text-xs">{ket}</DialogDescription>}
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>

        <DialogFooter className="flex-col gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          {konfirmasi ? (
            <>
              <p id="gizi-buang-ket" className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                <CircleAlert className="size-3.5" aria-hidden="true" /> Isian belum disimpan. Buang perubahan?
              </p>
              <div className="flex justify-end gap-2">
                <Button type="button" size="xs" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => onOpenChange(false)}>
                  Buang isian
                </Button>
                <Button ref={lanjutRef} type="button" size="xs" aria-describedby="gizi-buang-ket" onClick={() => setKonfirmasi(false)}>
                  Lanjut mengisi
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0 text-xs">{galat ?? <span className="text-slate-500">Ctrl/⌘ + Enter untuk menyimpan</span>}</div>
              <div className="flex shrink-0 justify-end gap-2">
                <Button type="button" size="xs" variant="outline" disabled={sibuk} onClick={() => minta(false)}>Batal</Button>
                <Button type="button" size="xs" disabled={sibuk} onClick={onSimpan}>
                  {sibuk && <Spinner className="size-3" />}
                  {labelSimpan}
                </Button>
              </div>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Ringkasan galat di kaki dialog: tautan yang memfokuskan isian bermasalah. */
export function RingkasanGalat({ galat, onLompat }: { galat: { kunci: string; pesan: string }[]; onLompat: (kunci: string) => void }) {
  if (!galat.length) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-red-700">
      <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="font-medium">{galat.length} isian perlu diperbaiki:</span>
      {galat.slice(0, 3).map((g) => (
        <button key={g.kunci} type="button" onClick={() => onLompat(g.kunci)} className="underline underline-offset-2 hover:text-red-900">
          {g.pesan}
        </button>
      ))}
    </div>
  );
}

/** Label + isian + galat, dengan id terhubung (aria-describedby hanya saat galat tampil). */
export function Isian({
  id, label, wajib, galat, hint, children, className,
}: { id: string; label: string; wajib?: boolean; galat?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-1", className)}>
      <label htmlFor={id} className="text-xs font-medium text-slate-700">
        {label}{wajib && <span className="text-red-600" aria-hidden="true"> *</span>}
      </label>
      {children}
      {galat ? (
        <p id={`${id}-galat`} className="flex items-center gap-1 text-[11px] text-red-700">
          <CircleAlert className="size-3" aria-hidden="true" /><span className="sr-only">Galat: </span>{galat}
        </p>
      ) : hint ? <p id={`${id}-hint`} className="text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}

/** Props aksesibilitas isian sesuai keadaan galat. */
export const ariaGalat = (id: string, galat?: string) =>
  galat ? { "aria-invalid": true as const, "aria-describedby": `${id}-galat` } : {};
