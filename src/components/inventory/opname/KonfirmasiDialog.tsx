"use client";

// Dialog konfirmasi Stok Opname (posting · batalkan sesi · tinggalkan perubahan). Menggantikan dua
// dialog portal buatan sendiri dengan Dialog shadcn (fokus terkunci, Esc, kembali fokus ke pemicu).
// Selama `sibuk`, dialog tak bisa ditutup dan tombol tetap fokusabel (aria-disabled, bukan disabled).
// Komponen shadcn: Dialog · Button · Spinner.

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

type Nada = "emerald" | "rose" | "amber";

const IKON: Record<Nada, string> = {
  emerald: "bg-emerald-50 text-emerald-700",
  rose: "bg-rose-50 text-rose-700",
  amber: "bg-amber-50 text-amber-700",
};
const TOMBOL: Record<Nada, string> = {
  emerald: "",
  rose: "bg-rose-600 text-white hover:bg-rose-700",
  amber: "bg-amber-600 text-white hover:bg-amber-700",
};

export interface AksiKonfirmasi {
  label: string;
  labelSibuk?: string;
  ikon?: LucideIcon;
  onClick: () => void;
}

export default function KonfirmasiDialog({
  open,
  onBatal,
  nada,
  ikon: Ikon,
  judul,
  subjudul,
  children,
  utama,
  kedua,
  labelBatal = "Kembali",
  sibuk = false,
}: {
  open: boolean;
  onBatal: () => void;
  nada: Nada;
  ikon: LucideIcon;
  judul: string;
  subjudul?: string;
  children: ReactNode;
  utama: AksiKonfirmasi;
  /** Aksi alternatif (mis. "Tinggalkan tanpa menyimpan"). */
  kedua?: AksiKonfirmasi;
  labelBatal?: string;
  sibuk?: boolean;
}) {
  const UtamaIkon = utama.ikon;
  const KeduaIkon = kedua?.ikon;
  const jaga = (f: () => void) => () => {
    if (!sibuk) f();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !sibuk && onBatal()}>
      <DialogContent data-accent={nada} className="gap-0 border-0 p-0 text-foreground sm:max-w-md" showCloseButton={!sibuk}>
        <DialogHeader className="px-5 pt-5 text-left">
          <div className="flex items-center gap-3 pr-6">
            <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", IKON[nada])}>
              <Ikon className="size-4" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-sm font-semibold">{judul}</DialogTitle>
              {subjudul && <DialogDescription className="truncate text-xs tabular-nums">{subjudul}</DialogDescription>}
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-3 px-5 py-4 text-xs/relaxed text-muted-foreground">{children}</div>

        <DialogFooter className="flex-wrap gap-2 px-5 pb-5 sm:justify-end">
          <Button type="button" size="xs" variant="secondary" onClick={jaga(onBatal)} aria-disabled={sibuk} className="aria-disabled:opacity-50">
            {labelBatal}
          </Button>
          {kedua && (
            <Button type="button" size="xs" variant="ghost" onClick={jaga(kedua.onClick)} aria-disabled={sibuk} className="text-rose-700 hover:text-rose-800 aria-disabled:opacity-50">
              {KeduaIkon && <KeduaIkon aria-hidden="true" />}
              {kedua.label}
            </Button>
          )}
          <Button type="button" size="xs" onClick={jaga(utama.onClick)} aria-disabled={sibuk} className={cn(TOMBOL[nada], "aria-disabled:cursor-wait aria-disabled:opacity-60")}>
            {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : UtamaIkon && <UtamaIkon aria-hidden="true" />}
            {sibuk ? (utama.labelSibuk ?? utama.label) : utama.label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
