import { ArrowRight, UserSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Layar, TOMBOL } from "../Layar";
import { IsianKode, useKodeLengkap } from "../papan/IsianKode";

interface Props {
  kode: string;
  takDitemukan: boolean;
  onIsi: (kode: string) => void;
  onAmbil: (kode: string) => void;
  onPakaiNama: () => void;
}

export function BerandaFarmasi({ kode, takDitemukan, onIsi, onAmbil, onPakaiNama }: Props) {
  const { galat, hapusGalat, kirim } = useKodeLengkap(kode, onAmbil);

  return (
    <Layar
      judul="Ambil nomor farmasi"
      ket="Untuk pasien rawat jalan yang sudah selesai diperiksa di poli dan mendapat resep hari ini."
      papan="bawah"
      onKirim={kirim}
      lain={
        <Button variant="outline" className={TOMBOL} onClick={onPakaiNama}>
          <UserSearch aria-hidden />
          Cari dengan nama
        </Button>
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
        ket={
          takDitemukan
            ? "Periksa lagi huruf dan angkanya, atau cari dengan nama dan tanggal lahir."
            : "Kode ada di struk pendaftaran atau di aplikasi Mobile JKN."
        }
      />
    </Layar>
  );
}
