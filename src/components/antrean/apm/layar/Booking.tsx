import { useState } from "react";
import { Search } from "lucide-react";
import { normalKode } from "@/lib/antrean/apm/isian";
import { Layar } from "../Layar";
import { fokusGalat, IsianKiosk } from "../papan/IsianKiosk";

const PANJANG_KODE = { min: 8, maks: 32 };

interface Props {
  kode: string;
  takDitemukan: boolean;
  onIsi: (kode: string) => void;
  onPeriksa: (kode: string) => void;
  onKembali: () => void;
}

export function LayarBooking({ kode, takDitemukan, onIsi, onPeriksa, onKembali }: Props) {
  const [galat, setGalat] = useState<string>();

  const kirim = () => {
    if (kode.length >= PANJANG_KODE.min) return onPeriksa(kode);
    const g = "Masukkan kode booking lengkap, paling sedikit 8 huruf atau angka.";
    setGalat(g);
    fokusGalat({ kode: g }, ["kode"]);
  };

  return (
    <Layar
      judul="Check-in Mobile JKN"
      ket="Masukkan kode booking dari aplikasi Mobile JKN."
      papan="bawah"
      onKembali={onKembali}
      onKirim={kirim}
      utama={{ label: "Periksa kode", ikon: <Search aria-hidden /> }}
    >
      <div className="max-w-2xl">
        <IsianKiosk
          id="kode"
          label="Kode booking"
          tata="kode"
          pertama
          nilai={kode}
          galat={galat}
          onUbah={(v) => {
            setGalat(undefined);
            onIsi(normalKode(v).slice(0, PANJANG_KODE.maks));
          }}
          ket={
            takDitemukan
              ? "Periksa lagi huruf dan angkanya. Bila tetap tidak ditemukan, tunjukkan kode Anda ke petugas loket admisi."
              : "Kode ada di rincian antrean pada aplikasi. Tidak perlu mengetik spasi atau tanda hubung."
          }
          className="h-18 text-3xl font-medium tracking-wider md:text-3xl"
        />
      </div>
    </Layar>
  );
}
