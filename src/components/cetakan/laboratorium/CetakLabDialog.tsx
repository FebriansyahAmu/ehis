"use client";

import { Printer } from "lucide-react";
import type { LabOrder } from "@/components/lab/labShared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NilaiKritisSheet } from "./NilaiKritisSheet";
import { PermintaanLabSheet } from "./PermintaanLabSheet";

const LEMBAR = {
  permintaan: { judul: "Cetak lembar permintaan lab", Isi: PermintaanLabSheet },
  kritis: { judul: "Cetak catatan nilai kritis", Isi: NilaiKritisSheet },
};

export type LembarCetakLab = keyof typeof LEMBAR;

export function CetakLabDialog({ order, lembar, onTutup }: { order: LabOrder; lembar: LembarCetakLab | null; onTutup: () => void }) {
  return (
    <Dialog open={lembar !== null} onOpenChange={(buka) => { if (!buka) onTutup(); }}>
      {lembar && <Isi order={order} {...LEMBAR[lembar]} />}
    </Dialog>
  );
}

function Isi({ order, judul, Isi: Lembar }: { order: LabOrder } & (typeof LEMBAR)[LembarCetakLab]) {
  return (
    <DialogContent
      data-accent="sky"
      className="top-3 right-3 bottom-3 left-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none md:top-6 md:right-6 md:bottom-6 md:left-6"
    >
      <style>{"@page { size: A4 portrait; margin: 10mm; }"}</style>
      <DialogHeader className="no-print flex-row flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5 pr-12 text-left">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-sm">{judul}</DialogTitle>
          <DialogDescription className="truncate text-xs tabular-nums">A4 · {order.namaPasien} · {order.noRM}</DialogDescription>
        </div>
        <Button size="xs" onClick={() => window.print()}>
          <Printer aria-hidden />
          Cetak
        </Button>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-5">
        <div className="print-area mx-auto w-[210mm] max-w-full bg-white shadow-sm ring-1 ring-slate-200" data-paper="A4">
          <Lembar order={order} />
        </div>
      </div>
    </DialogContent>
  );
}
