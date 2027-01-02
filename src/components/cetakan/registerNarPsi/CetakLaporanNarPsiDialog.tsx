"use client";

// Dialog pratinjau + cetak Laporan Pemakaian Narkotika/Psikotropika (A4 lanskap). Pilih kategori yang
// dicetak lewat grup tombol. Infra cetak global: `.print-area` (satu-satunya yang tercetak) + `.no-print`.
// Kotak gulir pratinjau sengaja TIDAK `relative` agar `.print-area` berpatokan ke kotak dialog.
// Komponen shadcn: Dialog · Button.

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Segmen } from "@/components/shared/landing/Segmen";
import type { NarPsiKategori, RegisterNarPsiDTO } from "@/lib/schemas/farmasi/registerNarPsi";
import { LaporanNarPsiSheet } from "./LaporanNarPsiSheet";

type Pilihan = "semua" | NarPsiKategori;

export default function CetakLaporanNarPsiDialog({
  open, onOpenChange, data, lokasiNama, awal = "semua",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data: RegisterNarPsiDTO | null;
  lokasiNama: string;
  awal?: Pilihan;
}) {
  return (
    <Dialog open={open && data !== null} onOpenChange={onOpenChange}>
      {open && data && <Isi data={data} lokasiNama={lokasiNama} awal={awal} />}
    </Dialog>
  );
}

function Isi({ data, lokasiNama, awal }: { data: RegisterNarPsiDTO; lokasiNama: string; awal: Pilihan }) {
  const [pilih, setPilih] = useState<Pilihan>(awal);
  const [dicetak] = useState(() => new Date());
  const kategori: NarPsiKategori[] = pilih === "semua" ? ["Narkotika", "Psikotropika"] : [pilih];

  return (
    <DialogContent
      data-accent="emerald"
      data-cetak
      className="top-3 right-3 bottom-3 left-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none md:top-6 md:right-6 md:bottom-6 md:left-6"
    >
      <style>{"@page { size: A4 landscape; margin: 10mm; }"}</style>
      <DialogHeader className="no-print flex-row flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5 pr-12 text-left">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-sm">Cetak laporan pemakaian N/P</DialogTitle>
          <DialogDescription className="text-xs tabular-nums">A4 lanskap · {lokasiNama}</DialogDescription>
        </div>
        <Segmen<Pilihan>
          label="Kategori yang dicetak"
          value={pilih}
          onChange={setPilih}
          opsi={[
            { value: "semua", label: "Keduanya" },
            { value: "Narkotika", label: "Narkotika" },
            { value: "Psikotropika", label: "Psikotropika" },
          ]}
        />
        <Button size="xs" onClick={() => setTimeout(() => window.print(), 50)}><Printer />Cetak</Button>
      </DialogHeader>

      <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-5">
        <div className="print-area mx-auto w-[1123px] max-w-full bg-white shadow-sm ring-1 ring-slate-200">
          <LaporanNarPsiSheet data={data} kategori={kategori} lokasiNama={lokasiNama} dicetak={dicetak} />
        </div>
      </div>
    </DialogContent>
  );
}
