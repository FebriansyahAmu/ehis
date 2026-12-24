"use client";

import { CariPasien } from "../layar/CariPasien";
import { RangkaApm } from "../RangkaApm";
import { useFullscreen } from "../useFullscreen";
import { BerandaFarmasi } from "./BerandaFarmasi";
import { CariNama } from "./CariNama";
import { PilihKunjungan } from "./PilihKunjungan";
import { adaDataPasien } from "./stateFarmasi";
import { TiketFarmasi } from "./TiketFarmasi";
import { useAnjunganFarmasi, type AnjunganFarmasi } from "./useAnjunganFarmasi";

export default function ApmFarmasiPage() {
  const anjungan = useAnjunganFarmasi();
  const { s, kirim } = anjungan;
  const layarPenuh = useFullscreen();
  const ulang = () => kirim({ type: "ulang" });

  return (
    <RangkaApm
      judul="Anjungan farmasi rawat jalan"
      state={s}
      diBeranda={s.layar === "beranda"}
      adaData={adaDataPasien(s)}
      layarPenuh={layarPenuh}
      onUlang={ulang}
    >
      <LayarFarmasi anjungan={anjungan} onMulai={layarPenuh.enter} onUlang={ulang} />
    </RangkaApm>
  );
}

interface PropsLayar {
  anjungan: AnjunganFarmasi;
  onMulai: () => void;
  onUlang: () => void;
}

function LayarFarmasi({ anjungan: { s, kirim, ambil, cari }, onMulai, onUlang }: PropsLayar) {
  const onKembali = () => kirim({ type: "mundur" });

  switch (s.layar) {
    case "beranda":
      return (
        <BerandaFarmasi
          kode={s.isian.kode}
          takDitemukan={s.galat?.takDitemukan ?? false}
          onIsi={(kode) => kirim({ type: "isi", isian: { kode } })}
          onAmbil={(kode) => {
            onMulai();
            void ambil(kode);
          }}
          onCariDengan={(cara) => {
            onMulai();
            kirim({ type: "cariDengan", cara });
          }}
        />
      );
    case "nama":
      return (
        <CariNama
          isian={s.isian}
          onIsi={(isian) => kirim({ type: "isi", isian })}
          onCari={(input) => void cari(input)}
          onKembali={onKembali}
        />
      );
    case "nomor":
      return (
        <CariPasien
          isian={s.isian}
          utama="Ambil nomor"
          onIsi={(isian) => kirim({ type: "isi", isian })}
          onCari={(input) => void cari(input)}
          onKembali={onKembali}
        />
      );
    case "pilih":
      return (
        <PilihKunjungan kunjungan={s.kunjungan} onPilih={(kode) => void ambil(kode)} onKembali={onKembali} />
      );
    case "tiket":
      return s.tiket && <TiketFarmasi tiket={s.tiket} onSelesai={onUlang} />;
  }
}
