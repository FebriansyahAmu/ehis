"use client";

// Konfirmasi sebelum grouping iDRG bila pra-cek lokal menemukan masalah koding (EG-26 · C-E2).
// Grouper E-Klaim tetap penentu akhir — pra-cek bisa keliru untuk kasus khusus — jadi koder BOLEH tetap
// grouping; dialog hanya memastikan keputusan itu disadari. Fokus awal di "Perbaiki koding" (aksi aman).
// Komponen shadcn: Dialog · Button.

import { ListChecks, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { TemuanPraCek } from "@/lib/eklaim/praCekIdrg";

export default function PraCekGroupingDialog({
  temuan,
  buka,
  simpanDulu,
  onTutup,
  onLanjut,
}: {
  temuan: TemuanPraCek[];
  buka: boolean;
  /** Aksi yang ditunda = "Simpan & grouping" (koding belum tersimpan). */
  simpanDulu: boolean;
  onTutup: () => void;
  onLanjut: () => void;
}) {
  return (
    <Dialog open={buka} onOpenChange={(b) => !b && onTutup()}>
      <DialogContent data-accent="teal" className="gap-3 p-5 sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="text-sm">Pra-cek menemukan {temuan.length} masalah koding</DialogTitle>
          <DialogDescription className="text-xs">
            Grouper E-Klaim kemungkinan menjawab kode <b className="tabular-nums">36…</b> (tidak bisa di-grouping) dan final
            iDRG akan ditolak. Sebaiknya perbaiki koding dulu.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
          {temuan.map((t) => (
            <li key={t.kode} className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold text-amber-950">
                <span className="rounded bg-white px-1.5 py-px text-[10px] font-medium text-amber-900 tabular-nums ring-1 ring-amber-200">{t.kode}</span>
                {t.judul}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-950/90">{t.saran}</p>
              {t.kodeTerkait.length > 0 && (
                <p className="mt-0.5 text-[10px] text-amber-900/80 tabular-nums">Kode terkait: {t.kodeTerkait.join(", ")}</p>
              )}
            </li>
          ))}
        </ul>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" size="xs" variant="outline" onClick={onLanjut}>
            <Play aria-hidden="true" />
            {simpanDulu ? "Tetap simpan & grouping" : "Tetap grouping"}
          </Button>
          <Button type="button" size="xs" onClick={onTutup} autoFocus>
            <ListChecks aria-hidden="true" />
            Perbaiki koding
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
