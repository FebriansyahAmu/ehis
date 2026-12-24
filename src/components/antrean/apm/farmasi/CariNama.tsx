import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { lahirDariKetikan, maskTanggal, rapikanNama } from "@/lib/antrean/apm/isian";
import { HURUF_NAMA_MIN, type CariPasienFarmasiInput } from "@/lib/schemas/antrean/anjunganFarmasi";
import { Layar } from "../Layar";
import { fokusGalat, IsianKiosk } from "../papan/IsianKiosk";
import type { IsianFarmasi } from "./stateFarmasi";

type Medan = "nama" | "lahir";

interface Props {
  isian: Pick<IsianFarmasi, Medan>;
  onIsi: (isian: Partial<IsianFarmasi>) => void;
  onCari: (input: CariPasienFarmasiInput) => void;
  onKembali: () => void;
}

export function CariNama({ isian, onIsi, onCari, onKembali }: Props) {
  const [galat, setGalat] = useState<Partial<Record<Medan, string>>>({});

  const cari = () => {
    const nama = isian.nama.trim();
    const tanggalLahir = lahirDariKetikan(isian.lahir, new Date());
    const namaCukup = nama.length >= HURUF_NAMA_MIN;
    if (namaCukup && tanggalLahir) return onCari({ nama, tanggalLahir });
    const g = {
      nama: namaCukup ? undefined : `Masukkan nama, paling sedikit ${HURUF_NAMA_MIN} huruf.`,
      lahir: tanggalLahir ? undefined : "Masukkan tanggal lahir lengkap, contoh 17/08/1965.",
    };
    setGalat(g);
    fokusGalat(g, ["nama", "lahir"]);
  };

  const isi = (medan: Medan, nilai: string) => {
    onIsi({ [medan]: nilai });
    setGalat((g) => ({ ...g, [medan]: undefined }));
  };

  return (
    <Layar
      judul="Cari dengan nama"
      ket="Nama dan tanggal lahir dicocokkan dengan kunjungan poli hari ini."
      papan="bawah"
      onKembali={onKembali}
      onKirim={cari}
      utama={{ label: "Ambil nomor", ikon: <ArrowRight aria-hidden /> }}
    >
      <div className="grid gap-5 @2xl:grid-cols-[3fr_2fr]">
        <IsianKiosk
          id="nama"
          label="Nama pasien"
          tata="nama"
          pertama
          nilai={isian.nama}
          onUbah={(v) => isi("nama", rapikanNama(v))}
          ket="Boleh sebagian nama saja."
          galat={galat.nama}
        />
        <IsianKiosk
          id="lahir"
          label="Tanggal lahir"
          tata="angka"
          contoh="HH/BB/TTTT"
          nilai={isian.lahir}
          onUbah={(v) => isi("lahir", maskTanggal(v))}
          ket="Hari, bulan, lalu tahun."
          galat={galat.lahir}
        />
      </div>
    </Layar>
  );
}
