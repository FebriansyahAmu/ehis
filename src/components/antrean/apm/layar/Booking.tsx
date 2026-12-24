import { Search } from "lucide-react";
import { Layar } from "../Layar";
import { IsianKode, useKodeLengkap } from "../papan/IsianKode";

interface Props {
  kode: string;
  takDitemukan: boolean;
  onIsi: (kode: string) => void;
  onPeriksa: (kode: string) => void;
  onKembali: () => void;
}

export function LayarBooking({ kode, takDitemukan, onIsi, onPeriksa, onKembali }: Props) {
  const { galat, hapusGalat, kirim } = useKodeLengkap(kode, onPeriksa);

  return (
    <Layar
      judul="Check-in booking"
      ket="Masukkan kode booking dari aplikasi Mobile JKN atau struk booking Anda."
      papan="bawah"
      onKembali={onKembali}
      onKirim={kirim}
      utama={{ label: "Periksa kode", ikon: <Search aria-hidden /> }}
    >
      <IsianKode
        kode={kode}
        galat={galat}
        onIsi={(k) => {
          hapusGalat();
          onIsi(k);
        }}
        onLengkap={onPeriksa}
        ket={
          takDitemukan
            ? "Periksa lagi huruf dan angkanya. Bila tetap tidak ditemukan, tunjukkan kode Anda ke petugas loket admisi."
            : "Kode ada di rincian antrean pada aplikasi atau di struk. Tidak perlu mengetik spasi atau tanda hubung."
        }
      />
    </Layar>
  );
}
