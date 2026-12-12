"use client";

// Primitif tampilan kecil tab Rencana Asuhan: isian berlabel + pesan galat, dialog konfirmasi
// hapus (fokus awal di tombol aman), dan lencana status bertitik.

import { useState, type ReactNode } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";

/** Isian berlabel. `galat` ditampilkan di bawah (ikon + teks, bukan warna saja). */
export function Isian({
  id, label, wajib, bantuan, galat, children, className,
}: {
  id?: string;
  label: ReactNode;
  wajib?: boolean;
  bantuan?: ReactNode;
  galat?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className="text-xs font-medium text-slate-700">
        {label}
        {wajib && <span aria-hidden="true" className="text-red-600">*</span>}
      </Label>
      {children}
      {galat ? (
        <p id={id ? `${id}-galat` : undefined} className="flex items-center gap-1 text-xs text-red-700">
          <CircleAlert className="size-3.5 shrink-0" aria-label="Galat" role="img" />
          {galat}
        </p>
      ) : bantuan ? (
        <p className="text-[11px] text-slate-500">{bantuan}</p>
      ) : null}
    </div>
  );
}

/** Lencana status: titik warna + label (warna tidak berdiri sendiri). */
export function LencanaStatus({ label, badge, dot, className }: { label: string; badge: string; dot: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium", badge, className)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", dot)} />
      {label}
    </span>
  );
}

/** Konfirmasi hapus. Fokus awal = "Batal"; tak bisa ditutup selama proses berjalan. */
export function KonfirmasiHapus({
  open, judul, deskripsi, onOpenChange, onHapus,
}: {
  open: boolean;
  judul: string;
  deskripsi: ReactNode;
  onOpenChange: (buka: boolean) => void;
  onHapus: () => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  async function hapus() {
    setBusy(true);
    const ok = await onHapus();
    setBusy(false);
    if (ok) onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={(b) => { if (!busy) onOpenChange(b); }}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!busy}
        onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}
        onInteractOutside={(e) => { if (busy) e.preventDefault(); }}
        className="sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="text-base">{judul}</DialogTitle>
          <DialogDescription className="text-sm">{deskripsi}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button size="xs" variant="outline" autoFocus disabled={busy} onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button size="xs" className="bg-red-600 text-white hover:bg-red-700" disabled={busy} onClick={hapus}>
            {busy && <Loader2 className="animate-spin" />}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
