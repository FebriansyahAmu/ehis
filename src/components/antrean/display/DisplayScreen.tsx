"use client";

import { aturanUmum, useAturanDisplay } from "@/lib/antrean/display/aturDisplayStore";
import { JUDUL_TAHAP, panggilanContoh } from "@/lib/antrean/display/panggilan";
import { SIARAN_UMUM } from "@/lib/antrean/display/siaran";
import { LayarAntrean } from "./LayarAntrean";
import { PilihTahap } from "./PilihTahap";

export default function DisplayScreen() {
  const { tahap } = useAturanDisplay(aturanUmum);
  return (
    <LayarAntrean
      judul={JUDUL_TAHAP[tahap]}
      store={aturanUmum}
      sumber={SIARAN_UMUM}
      tahap={tahap}
      buatContoh={() => panggilanContoh(tahap === "Semua" ? "Admisi" : tahap)}
      pilihanPanggilan={<PilihTahap tahap={tahap} onUbah={(baru) => aturanUmum.ubah({ tahap: baru })} />}
    />
  );
}
