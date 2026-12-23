"use client";

import { useMemo } from "react";
import { useMuat } from "@/hooks/useMuat";
import { getPoliDisplay } from "@/lib/api/antrean/display";
import { aturanPoli, useAturanDisplay } from "@/lib/antrean/display/aturDisplayStore";
import { JUDUL_TAHAP, panggilanContoh } from "@/lib/antrean/display/panggilan";
import { siaranPoli } from "@/lib/antrean/display/siaran";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { LayarAntrean } from "./LayarAntrean";
import { PilihPoli } from "./PilihPoli";
import { useDiPeramban } from "./displayShared";

const buatContoh = (): PanggilanDTO => ({
  ...panggilanContoh("Poli"),
  pasien: "Contoh Nama Pasien",
  dokter: "dr. Contoh Nama Dokter",
});

export default function DisplayPoli() {
  const { poli } = useAturanDisplay(aturanPoli);
  const diPeramban = useDiPeramban();
  const { data: daftar, galat, muat } = useMuat(getPoliDisplay);

  const saring = poli.join(",");
  const sumber = useMemo(() => (diPeramban ? siaranPoli(saring) : null), [diPeramban, saring]);
  const satuPoli = poli.length === 1 ? daftar?.find((p) => p.id === poli[0]) : undefined;

  return (
    <LayarAntrean
      judul={satuPoli ? `Antrean ${satuPoli.nama}` : JUDUL_TAHAP.Poli}
      store={aturanPoli}
      sumber={sumber}
      tahap="Poli"
      buatContoh={buatContoh}
      pilihanPanggilan={
        <PilihPoli
          daftar={daftar}
          galat={galat}
          onMuat={() => void muat()}
          dipilih={poli}
          onUbah={(baru) => aturanPoli.ubah({ poli: baru })}
        />
      }
    />
  );
}
