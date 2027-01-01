"use client";

import type { ReactNode } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function DialogCetakA4({ judul, ket, aksen = "sky", onTutup, children }: {
  judul: string;
  ket: string;
  aksen?: "sky" | "emerald";
  onTutup: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(buka) => { if (!buka) onTutup(); }}>
      <DialogContent
        data-accent={aksen}
        className="top-3 right-3 bottom-3 left-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none md:top-6 md:right-6 md:bottom-6 md:left-6"
      >
        <style>{"@page { size: A4 portrait; margin: 10mm; }"}</style>
        <DialogHeader className="no-print flex-row flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5 pr-12 text-left">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-sm">{judul}</DialogTitle>
            <DialogDescription className="truncate text-xs tabular-nums">A4 · {ket}</DialogDescription>
          </div>
          <Button size="xs" onClick={() => window.print()}>
            <Printer aria-hidden />
            Cetak
          </Button>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-5">
          <div className="print-area mx-auto w-[210mm] max-w-full bg-white shadow-sm ring-1 ring-slate-200" data-paper="A4">{children}</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
