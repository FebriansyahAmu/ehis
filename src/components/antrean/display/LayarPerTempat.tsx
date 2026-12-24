"use client";

import { useMemo } from "react";
import { useMuat } from "@/hooks/useMuat";
import { useAturanDisplay, type AturanStore } from "@/lib/antrean/display/aturDisplayStore";
import { JUDUL_TAHAP } from "@/lib/antrean/display/panggilan";
import type { SumberSiaran } from "@/lib/antrean/display/siaran";
import type { PanggilanDTO, TempatDisplayDTO } from "@/lib/schemas/antrean/display";
import { LayarAntrean } from "./LayarAntrean";
import { PilihTempat, type TeksPilihTempat } from "./PilihTempat";
import { useDiPeramban } from "./displayShared";

interface Props {
  tahap: "Poli" | "Farmasi";
  store: AturanStore;
  kunci: "poli" | "pos";
  ambilDaftar: (signal: AbortSignal) => Promise<TempatDisplayDTO[]>;
  siaran: (dipilih: string) => SumberSiaran;
  buatContoh: () => PanggilanDTO;
  teks: TeksPilihTempat;
}

export function LayarPerTempat({ tahap, store, kunci, ambilDaftar, siaran, buatContoh, teks }: Props) {
  const dipilih = useAturanDisplay(store)[kunci];
  const diPeramban = useDiPeramban();
  const { data: daftar, galat, muat } = useMuat(ambilDaftar);

  const saring = dipilih.join(",");
  const sumber = useMemo(() => (diPeramban ? siaran(saring) : null), [diPeramban, saring, siaran]);
  const satu = dipilih.length === 1 ? daftar?.find((t) => t.id === dipilih[0]) : undefined;

  return (
    <LayarAntrean
      judul={satu ? `Antrean ${satu.nama}` : JUDUL_TAHAP[tahap]}
      store={store}
      sumber={sumber}
      tahap={tahap}
      buatContoh={buatContoh}
      pilihanPanggilan={
        <PilihTempat
          teks={teks}
          daftar={daftar}
          galat={galat}
          onMuat={() => void muat()}
          dipilih={dipilih}
          onUbah={(baru) => store.ubah({ [kunci]: baru })}
        />
      }
    />
  );
}
