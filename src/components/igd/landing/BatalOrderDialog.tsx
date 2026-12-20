"use client";

// Konfirmasi "Batalkan order IGD" — kunjungan dibatalkan (bukan dihapus) dan pasien kembali ke loket
// pendaftaran. Fokus awal ke tombol aman ("Tidak"); selama proses dialog tak bisa ditutup.
// Komponen shadcn: Dialog · Button · Spinner.

import { XCircle } from "lucide-react";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { PENJAMIN_LABEL, inisial, type IgdItem } from "./igdLanding";
import { TriaseLencana } from "./igdUi";

export function BatalOrderDialog({
  item, busy, onConfirm, onClose,
}: {
  item: IgdItem | null;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={item !== null} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent
        data-accent="rose"
        showCloseButton={!busy}
        onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}
        onInteractOutside={(e) => { if (busy) e.preventDefault(); }}
        className="gap-3 p-4 sm:max-w-sm"
      >
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-sm">Batalkan order IGD?</DialogTitle>
          <DialogDescription className="text-xs">
            Kunjungan dibatalkan dan tidak tampil lagi di IGD. Pasien perlu didaftarkan ulang di loket bila tetap dilayani.
          </DialogDescription>
        </DialogHeader>

        {item && (
          <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-2.5">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-slate-700 shadow-xs">
              {inisial(item.nama)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-slate-900">{item.nama}</p>
              <p className="truncate text-[11px] text-slate-500 tabular-nums">
                {item.noRM} · {item.noKunjungan} · {PENJAMIN_LABEL[item.penjamin] ?? item.penjamin}
              </p>
            </div>
            <TriaseLencana triase={item.triase} ringkas />
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <DialogClose asChild>
            <Button variant="outline" size="xs" disabled={busy} autoFocus>Tidak</Button>
          </DialogClose>
          <Button size="xs" variant="destructive" onClick={onConfirm} aria-disabled={busy} className="aria-disabled:opacity-70">
            {busy ? <Spinner /> : <XCircle aria-hidden="true" />}
            {busy ? "Membatalkan…" : "Ya, batalkan order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
