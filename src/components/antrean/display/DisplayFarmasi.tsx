"use client";

import { getPosFarmasiDisplay } from "@/lib/api/antrean/display";
import { aturanFarmasi } from "@/lib/antrean/display/aturDisplayStore";
import { panggilanContoh } from "@/lib/antrean/display/panggilan";
import { siaranFarmasi } from "@/lib/antrean/display/siaran";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { LayarPerTempat } from "./LayarPerTempat";

const TEKS = {
  tempat: "pos farmasi",
  label: "Pos farmasi yang tampil",
  semua: "Semua pos farmasi tampil, beserta nama pasiennya. Centang untuk membatasi.",
  dibatasi: "Hanya pasien pos farmasi terpilih yang tampil. Suara hanya membacakan nomor dan loket.",
  galat: "Daftar pos farmasi belum termuat",
  kosong: "Belum ada pos farmasi di Pengaturan antrean.",
};

const buatContoh = (): PanggilanDTO => ({ ...panggilanContoh("Farmasi"), pasien: "Contoh Nama Pasien" });

export default function DisplayFarmasi() {
  return (
    <LayarPerTempat
      tahap="Farmasi"
      store={aturanFarmasi}
      kunci="pos"
      ambilDaftar={getPosFarmasiDisplay}
      siaran={siaranFarmasi}
      buatContoh={buatContoh}
      teks={TEKS}
    />
  );
}
