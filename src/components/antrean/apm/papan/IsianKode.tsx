import { useState, type ReactNode } from "react";
import { normalKode } from "@/lib/antrean/apm/isian";
import { fokusGalat, IsianKiosk } from "./IsianKiosk";

const PANJANG_KODE = { min: 8, maks: 32 };

interface Props {
  kode: string;
  ket: ReactNode;
  galat: string | undefined;
  onIsi: (kode: string) => void;
}

export function useKodeLengkap(kode: string, onLengkap: (kode: string) => void) {
  const [galat, setGalat] = useState<string>();
  const kirim = () => {
    if (kode.length >= PANJANG_KODE.min) return onLengkap(kode);
    const pesan = "Masukkan kode booking lengkap, paling sedikit 8 huruf atau angka.";
    setGalat(pesan);
    fokusGalat({ kode: pesan }, ["kode"]);
  };
  return { galat, hapusGalat: () => setGalat(undefined), kirim };
}

export function IsianKode({ kode, ket, galat, onIsi }: Props) {
  return (
    <div className="max-w-2xl">
      <IsianKiosk
        id="kode"
        label="Kode booking"
        tata="kode"
        pertama
        nilai={kode}
        galat={galat}
        onUbah={(v) => onIsi(normalKode(v).slice(0, PANJANG_KODE.maks))}
        ket={ket}
        className="h-18 text-3xl font-medium tracking-wider md:text-3xl"
      />
    </div>
  );
}
