"use client";

import { ShieldCheck, Wallet } from "lucide-react";
import type { CaraBayar } from "@/lib/antrean/types";
import { KartuPilihan } from "../KartuPilihan";
import { Layar } from "../Layar";

/** Pasien baru tidak mengetik apa pun: sekali sentuh, nomor loket admisi terbit dan biodata diisi petugas. */
export function LayarPasienBaru({ onAmbil, onKembali }: { onAmbil: (c: CaraBayar) => void; onKembali: () => void }) {
  return (
    <Layar judul="Ambil nomor loket admisi" ket="Petugas yang mengisi data Anda. Sentuh cara membayar, nomornya langsung terbit." onKembali={onKembali}>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <KartuPilihan besar judul="BPJS Kesehatan" ket="Siapkan KTP, kartu BPJS, dan surat rujukan" ikon={ShieldCheck} onClick={() => onAmbil("BPJS")} />
        <KartuPilihan besar judul="Umum" ket="Siapkan KTP. Biaya dibayar di kasir" ikon={Wallet} onClick={() => onAmbil("Umum")} />
      </div>
    </Layar>
  );
}
