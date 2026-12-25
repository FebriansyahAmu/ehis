"use client";

// Pratinjau cetak formulir persetujuan/penolakan — shadcn Dialog layar penuh + lembar A4
// (`.print-area` global: hanya lembar yang tercetak). Draf (belum disimpan) diberi tanda jelas.

import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { InformedConsentDetailDTO } from "@/lib/schemas/informedConsent/informedConsent";
import { cn } from "@/lib/ui/utils";
import ICCetakTemplate from "./ICCetakTemplate";

export default function ICCetakModal({ detail, onOpenChange }: {
  /** null = tertutup. */
  detail: InformedConsentDetailDTO | null;
  onOpenChange: (o: boolean) => void;
}) {
  const draf = detail?.id === "draf";
  return (
    <Dialog open={!!detail} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-accent="sky"
        className={cn(
          "inset-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-xl border-0 bg-slate-100 p-0 sm:max-w-none md:inset-6",
          "print:static print:block print:overflow-visible print:rounded-none print:bg-white print:shadow-none",
        )}
      >
        <header className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
          <div className="min-w-0">
            <DialogTitle className="text-sm font-semibold text-slate-900">
              {detail?.keputusan === "menolak" ? "Penolakan tindakan kedokteran" : "Persetujuan tindakan kedokteran"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {draf
                ? "Pratinjau draf — nomor formulir terbit saat disimpan. Jangan cetak draf untuk ditandatangani."
                : `A4 · ${detail?.noFormulir ?? ""} · ${detail?.tindakanNama ?? ""}`}
            </DialogDescription>
          </div>
          <div className="flex items-center gap-1.5">
            {!draf && (
              <Button type="button" size="xs" onClick={() => window.print()} autoFocus>
                <Printer aria-hidden /> Cetak / simpan PDF
              </Button>
            )}
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon-xs" aria-label="Tutup pratinjau" autoFocus={draf}>
                <X aria-hidden />
              </Button>
            </DialogClose>
          </div>
        </header>
        {detail && !detail.isiUtuh && (
          <p role="alert" className="no-print border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs/relaxed text-rose-900">
            Isi formulir ini tidak lagi sama dengan saat ditandatangani. Jangan dipakai sebagai bukti persetujuan sebelum diperiksa bagian rekam medis.
          </p>
        )}
        <div className="flex-1 overflow-auto px-3 py-5 print:overflow-visible print:p-0">
          <div data-paper="A4" className="print-area relative mx-auto w-198.5 max-w-full bg-white shadow-sm print:shadow-none">
            {draf && (
              <span aria-hidden className="no-print pointer-events-none absolute right-4 top-4 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                Draf
              </span>
            )}
            {detail && <ICCetakTemplate detail={detail} />}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
