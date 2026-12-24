"use client";

import { aturanFarmasi } from "@/lib/antrean/display/aturDisplayStore";
import { JUDUL_TAHAP, panggilanContoh } from "@/lib/antrean/display/panggilan";
import { SIARAN_FARMASI } from "@/lib/antrean/display/siaran";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { LayarAntrean } from "./LayarAntrean";
import { Pilihan } from "./aturUi";

const buatContoh = (): PanggilanDTO => ({ ...panggilanContoh("Farmasi"), pasien: "Contoh Nama Pasien" });

export default function DisplayFarmasi() {
  return (
    <LayarAntrean
      judul={JUDUL_TAHAP.Farmasi}
      store={aturanFarmasi}
      sumber={SIARAN_FARMASI}
      tahap="Farmasi"
      buatContoh={buatContoh}
      pilihanPanggilan={
        <Pilihan
          label="Panggilan yang tampil"
          ket="Semua loket farmasi, beserta nama pasiennya. Suara hanya membacakan nomor dan loket."
        />
      }
    />
  );
}
