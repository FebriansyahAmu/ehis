import { useState, type ReactNode } from "react";
import { normalKode, PANJANG_KODE } from "@/lib/antrean/apm/isian";
import { TombolPindai } from "../pindai/TombolPindai";
import { fokusGalat, IsianKiosk } from "./IsianKiosk";

const ID = "kode";

interface Props {
  kode: string;
  ket: ReactNode;
  galat: string | undefined;
  onIsi: (kode: string) => void;
  onLengkap: (kode: string) => void;
}

export function useKodeLengkap(kode: string, onLengkap: (kode: string) => void) {
  const [galat, setGalat] = useState<string>();
  const kirim = () => {
    if (kode.length >= PANJANG_KODE.min) return onLengkap(kode);
    const pesan = "Masukkan kode booking lengkap, paling sedikit 8 huruf atau angka.";
    setGalat(pesan);
    fokusGalat({ [ID]: pesan }, [ID]);
  };
  return { galat, hapusGalat: () => setGalat(undefined), kirim };
}

export function IsianKode({ kode, ket, galat, onIsi, onLengkap }: Props) {
  return (
    <div className="max-w-3xl">
      <IsianKiosk
        id={ID}
        label="Kode booking"
        tata="kode"
        pertama
        nilai={kode}
        galat={galat}
        onUbah={(v) => onIsi(normalKode(v).slice(0, PANJANG_KODE.maks))}
        ket={ket}
        samping={
          <TombolPindai
            idIsian={ID}
            className="h-18"
            onKode={(terbaca) => {
              onIsi(terbaca);
              onLengkap(terbaca);
            }}
          />
        }
        className="h-18 text-3xl font-medium tracking-wider md:text-3xl"
      />
    </div>
  );
}
