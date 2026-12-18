"use client";

// Dialog pratinjau + cetak Surat Rencana Kontrol (shadcn Dialog). Lebih dari satu surat → pilih
// lewat grup tombol. Infra cetak global: `.print-area` (satu-satunya yang tercetak) + `.no-print`.
// Kotak gulir pratinjau sengaja TIDAK `relative` agar `.print-area` (absolute saat cetak) berpatokan
// ke kotak dialog dan tidak terpotong overflow.

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { SuratRencanaKontrolSheet, type SuratKontrolCetak } from "./SuratRencanaKontrolSheet";

const tglPendek = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

export default function CetakSuratKontrolDialog({
  open, onOpenChange, list, awal = 0,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  list: SuratKontrolCetak[];
  /** Indeks surat yang dibuka lebih dulu. */
  awal?: number;
}) {
  return (
    <Dialog open={open && list.length > 0} onOpenChange={onOpenChange}>
      {open && list.length > 0 && <Isi list={list} awal={awal} />}
    </Dialog>
  );
}

function Isi({ list, awal }: { list: SuratKontrolCetak[]; awal: number }) {
  const [idx, setIdx] = useState(Math.min(awal, list.length - 1));
  const [dicetak] = useState(() => new Date());
  const aktif = list[idx];

  return (
    <DialogContent
      data-accent="emerald"
      className="top-3 right-3 bottom-3 left-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none md:top-6 md:right-6 md:bottom-6 md:left-6"
    >
      <style>{"@page { size: A4 portrait; margin: 10mm; }"}</style>
      <DialogHeader className="no-print flex-row flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5 pr-12 text-left">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-sm">Cetak surat rencana kontrol</DialogTitle>
          <DialogDescription className="text-xs tabular-nums">
            A4 · {aktif.peserta.nama} · No. {aktif.noSurat}
          </DialogDescription>
        </div>
        <Button size="xs" onClick={() => setTimeout(() => window.print(), 50)}><Printer />Cetak</Button>
      </DialogHeader>

      {list.length > 1 && (
        <div role="group" aria-label="Pilih surat" className="no-print flex flex-wrap gap-1.5 border-b border-slate-200 px-4 py-2">
          {list.map((s, i) => (
            <Button key={s.noSurat} size="xs" variant={i === idx ? "default" : "outline"} aria-pressed={i === idx}
              onClick={() => setIdx(i)} className={cn("tabular-nums", i !== idx && "text-slate-600")}>
              {tglPendek(s.tglRencana)} · {s.poliTujuan || "Poli"}
            </Button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-5">
        <div className="print-area mx-auto w-[794px] max-w-full bg-white shadow-sm ring-1 ring-slate-200" data-paper="A4">
          <SuratRencanaKontrolSheet data={aktif} dicetak={dicetak} />
        </div>
      </div>
    </DialogContent>
  );
}
