"use client";

import { getPoliDisplay } from "@/lib/api/antrean/display";
import { aturanPoli } from "@/lib/antrean/display/aturDisplayStore";
import { panggilanContoh } from "@/lib/antrean/display/panggilan";
import { siaranPoli } from "@/lib/antrean/display/siaran";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { LayarPerTempat } from "./LayarPerTempat";

const TEKS = {
  tempat: "poliklinik",
  label: "Poliklinik yang tampil",
  semua: "Semua poliklinik tampil. Centang untuk membatasi.",
  dibatasi: "Hanya pasien poliklinik terpilih yang dipanggil di layar ini.",
  galat: "Daftar poliklinik belum termuat",
  kosong: "Belum ada poliklinik di Pengaturan antrean.",
};

const buatContoh = (): PanggilanDTO => ({
  ...panggilanContoh("Poli"),
  pasien: "Contoh Nama Pasien",
  dokter: "dr. Contoh Nama Dokter",
});

export default function DisplayPoli() {
  return (
    <LayarPerTempat
      tahap="Poli"
      store={aturanPoli}
      kunci="poli"
      ambilDaftar={getPoliDisplay}
      siaran={siaranPoli}
      buatContoh={buatContoh}
      teks={TEKS}
    />
  );
}
