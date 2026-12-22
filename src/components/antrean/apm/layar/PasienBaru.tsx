"use client";

import { useState } from "react";
import { DoorClosed, ShieldCheck, Wallet } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldLabel } from "@/components/ui/field";
import type { CaraBayar } from "@/lib/antrean/types";
import { KartuPilihan } from "../KartuPilihan";
import { Layar } from "../Layar";

/** Pasien baru tidak mengetik apa pun: sekali sentuh, nomor loketnya terbit dan biodata diisi petugas. */
export function LayarPasienBaru({ tutup, adaPrioritas, onAmbil, onKembali }: {
  /** Tidak ada loket yang menerima nomor. */
  tutup: boolean;
  adaPrioritas: boolean;
  onAmbil: (c: CaraBayar, prioritas: boolean) => void;
  onKembali: () => void;
}) {
  const [prioritas, setPrioritas] = useState(false);

  if (tutup) {
    return (
      <Layar judul="Loket admisi sedang tutup" onKembali={onKembali}>
        <Alert className="rounded-2xl border-amber-300 bg-amber-50 p-5 text-amber-950 has-[>svg]:grid-cols-[1.5rem_1fr] [&>svg]:size-6">
          <DoorClosed className="text-amber-700" aria-hidden />
          <AlertTitle className="line-clamp-none text-lg">Nomor belum bisa diambil</AlertTitle>
          <AlertDescription className="text-base text-amber-900">Tanyakan jam buka loket ke petugas informasi.</AlertDescription>
        </Alert>
      </Layar>
    );
  }

  return (
    <Layar judul="Ambil nomor loket admisi" ket="Petugas yang mengisi data Anda. Sentuh cara membayar, nomornya langsung terbit." onKembali={onKembali}>
      {adaPrioritas && (
        <FieldLabel
          htmlFor="prioritas"
          className="mb-4 min-h-17 w-full items-center gap-4 rounded-2xl border border-border bg-background px-5 py-3 text-base font-normal shadow-xs transition-colors has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary"
        >
          <Checkbox id="prioritas" checked={prioritas} onCheckedChange={(v) => setPrioritas(v === true)} className="size-7 rounded-md bg-background [&_svg]:size-5" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug font-semibold text-pretty">Lansia, penyandang disabilitas, atau ibu hamil</span>
            <span className="block leading-snug text-muted-foreground">Centang bila sesuai, nomornya masuk ke loket prioritas</span>
          </span>
        </FieldLabel>
      )}
      <div className="grid gap-4 @3xl:grid-cols-2">
        <KartuPilihan besar judul="BPJS Kesehatan" ket="Siapkan KTP, kartu BPJS, dan surat rujukan" ikon={ShieldCheck} onClick={() => onAmbil("BPJS", prioritas)} />
        <KartuPilihan besar judul="Umum" ket="Siapkan KTP. Biaya dibayar di kasir" ikon={Wallet} onClick={() => onAmbil("Umum", prioritas)} />
      </div>
    </Layar>
  );
}
