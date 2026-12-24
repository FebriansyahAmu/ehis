import { ArrowRight, IdCard, UserSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Layar, TOMBOL } from "../Layar";
import { IsianKode, useKodeLengkap } from "../papan/IsianKode";
import type { CaraCari } from "./stateFarmasi";

interface Props {
  kode: string;
  takDitemukan: boolean;
  onIsi: (kode: string) => void;
  onAmbil: (kode: string) => void;
  onCariDengan: (cara: CaraCari) => void;
}

export function BerandaFarmasi({ kode, takDitemukan, onIsi, onAmbil, onCariDengan }: Props) {
  const { galat, hapusGalat, kirim } = useKodeLengkap(kode, onAmbil);

  return (
    <Layar
      judul="Ambil nomor farmasi"
      ket="Untuk pasien rawat jalan yang sudah selesai diperiksa di poli dan mendapat resep hari ini."
      papan="bawah"
      onKirim={kirim}
      lain={
        <>
          <Button variant="outline" className={TOMBOL} onClick={() => onCariDengan("nama")}>
            <UserSearch aria-hidden />
            Cari dengan nama
          </Button>
          <Button variant="outline" className={TOMBOL} onClick={() => onCariDengan("nomor")}>
            <IdCard aria-hidden />
            Pakai No. RM
          </Button>
        </>
      }
      utama={{ label: "Ambil nomor", ikon: <ArrowRight aria-hidden /> }}
    >
      <IsianKode
        kode={kode}
        galat={galat}
        onIsi={(k) => {
          hapusGalat();
          onIsi(k);
        }}
        onLengkap={onAmbil}
        ket={
          takDitemukan
            ? "Periksa lagi huruf dan angkanya, atau pakai nama atau No. RM dan tanggal lahir."
            : "Kode dan QR ada di struk pendaftaran. Kode juga ada di aplikasi Mobile JKN."
        }
      />
    </Layar>
  );
}
