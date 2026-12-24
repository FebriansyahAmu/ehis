"use client";

import type { NamaLayar } from "./apmState";
import { LangkahApm } from "./LangkahApm";
import type { PilihanAwal } from "./layar/Beranda";
import { LayarAktif } from "./LayarAktif";
import { RangkaApm } from "./RangkaApm";
import { useAnjungan } from "./useAnjungan";
import { useFullscreen } from "./useFullscreen";

const TANPA_DATA: readonly NamaLayar[] = ["beranda", "tiket"];

export default function ApmKioskPage() {
  const anjungan = useAnjungan();
  const { s, kirim, bukaPasienBaru } = anjungan;
  const layarPenuh = useFullscreen();
  const ulang = () => kirim({ type: "ulang" });

  const mulai = (layar: PilihanAwal) => {
    layarPenuh.enter();
    if (layar === "baru") void bukaPasienBaru();
    else kirim({ type: "ke", layar });
  };

  return (
    <RangkaApm
      judul="Anjungan pendaftaran mandiri"
      state={s}
      diBeranda={s.layar === "beranda"}
      adaData={!TANPA_DATA.includes(s.layar)}
      layarPenuh={layarPenuh}
      onUlang={ulang}
      langkah={<LangkahApm state={s} onKe={(layar) => kirim({ type: "ke", layar, arah: "mundur" })} />}
    >
      <LayarAktif anjungan={anjungan} onMulai={mulai} onUlang={ulang} />
    </RangkaApm>
  );
}
