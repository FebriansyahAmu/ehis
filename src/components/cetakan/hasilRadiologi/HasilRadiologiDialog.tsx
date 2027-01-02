"use client";

// Dialog pratinjau + cetak hasil Radiologi (A4 tegak). Infra cetak global: `.print-area` + `.no-print`.
// Kotak gulir pratinjau sengaja TIDAK `relative` agar `.print-area` berpatokan ke kotak dialog.
// Komponen shadcn: Dialog · Button.

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import type { RadResultDTO } from "@/lib/schemas/rad/radResult";
import { HasilRadiologiSheet } from "./HasilRadiologiSheet";

export interface DataCetakRad { order: RadOrderWorklistDTO; hasil: RadResultDTO }

export default function HasilRadiologiDialog({ data, onTutup }: { data: DataCetakRad | null; onTutup: () => void }) {
  return (
    <Dialog open={data !== null} onOpenChange={(v) => { if (!v) onTutup(); }}>
      {data && (
        <DialogContent
          data-accent="teal"
          data-cetak
          className="top-3 right-3 bottom-3 left-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none md:top-6 md:right-6 md:bottom-6 md:left-6"
        >
          <style>{"@page { size: A4 portrait; margin: 10mm; }"}</style>
          <DialogHeader className="no-print flex-row flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5 pr-12 text-left">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-sm">Cetak hasil radiologi</DialogTitle>
              <DialogDescription className="truncate text-xs tabular-nums">A4 · {data.order.namaPasien} · {data.order.noRM}</DialogDescription>
            </div>
            <Button size="xs" onClick={() => setTimeout(() => window.print(), 50)}><Printer aria-hidden="true" />Cetak</Button>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-5">
            <div className="print-area mx-auto w-[210mm] max-w-full bg-white shadow-sm ring-1 ring-slate-200" data-paper="A4">
              <HasilRadiologiSheet order={data.order} hasil={data.hasil} />
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
