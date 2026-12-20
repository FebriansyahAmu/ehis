"use client";

// Konfirmasi "Batalkan kunjungan" — kunjungan DIKEMBALIKAN ke loket admisi (bukan dihapus).
// Selama proses, dialog tidak bisa ditutup (Escape/klik luar diabaikan). Fokus awal ke tombol
// aman ("Tidak"). Komponen shadcn: Dialog · Button · Spinner.

import { Undo2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { PENJAMIN_CFG } from "../rjShared";
import { inisial, type RJItem } from "./rjLanding";
import { PoliChip, StatusLencana } from "./rjUi";

export function BatalKunjunganDialog({
  item, busy, onConfirm, onClose,
}: {
  item: RJItem | null;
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
          <DialogTitle className="text-sm">Batalkan kunjungan?</DialogTitle>
          <DialogDescription className="text-xs">
            Kunjungan dikembalikan ke loket admisi. Pasien perlu didaftarkan ulang bila pelayanan dilanjutkan.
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
                {item.noRM} · {item.noKunjungan} · {PENJAMIN_CFG[item.penjamin]?.label ?? item.penjamin}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <PoliChip poli={item.poli} className="bg-white" />
                <StatusLencana status={item.order} />
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <DialogClose asChild>
            <Button variant="outline" size="xs" disabled={busy} autoFocus>Tidak</Button>
          </DialogClose>
          <Button size="xs" variant="destructive" onClick={onConfirm} aria-disabled={busy} className="aria-disabled:opacity-70">
            {busy ? <Spinner /> : <Undo2 aria-hidden="true" />}
            {busy ? "Membatalkan…" : "Ya, kembalikan ke admisi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
