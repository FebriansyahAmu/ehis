"use client";

import { useMemo } from "react";
import { useBerkala } from "@/hooks/useBerkala";
import { useDiPeramban } from "@/hooks/useDiPeramban";
import { useMuat } from "@/hooks/useMuat";
import { useAturanDisplay, type AturanStore } from "@/lib/antrean/display/aturDisplayStore";
import { JUDUL_TAHAP } from "@/lib/antrean/display/panggilan";
import { periksaPilihan, pesanPilihanHilang, saringanLayar } from "@/lib/antrean/display/pilihanTempat";
import type { SumberSiaran } from "@/lib/antrean/display/siaran";
import type { PanggilanDTO, TempatDisplayDTO } from "@/lib/schemas/antrean/display";
import { LayarAntrean } from "./LayarAntrean";
import { PilihTempat, type TeksPilihTempat } from "./PilihTempat";

const SEGARKAN_DAFTAR_MS = 5 * 60_000;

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
  useBerkala(muat, SEGARKAN_DAFTAR_MS);

  const pilihan = useMemo(() => periksaPilihan(dipilih, daftar), [dipilih, daftar]);
  const { berlaku, hilang } = pilihan;
  const disaring = saringanLayar(dipilih, pilihan);
  const saring = disaring.join(",");
  const sumber = useMemo(() => (diPeramban ? siaran(saring) : null), [diPeramban, saring, siaran]);
  const satu = berlaku.length === 1 ? daftar?.find((t) => t.id === berlaku[0]) : undefined;

  return (
    <LayarAntrean
      judul={satu ? `Antrean ${satu.nama}` : JUDUL_TAHAP[tahap]}
      store={store}
      sumber={sumber}
      tahap={tahap}
      poliJadwal={kunci === "poli" ? disaring : undefined}
      catatan={pesanPilihanHilang(pilihan, teks.tempat)}
      buatContoh={buatContoh}
      onBukaAtur={() => void muat()}
      pilihanPanggilan={
        <PilihTempat
          teks={teks}
          daftar={daftar}
          galat={galat}
          onMuat={() => void muat()}
          dipilih={berlaku}
          hilang={hilang}
          onUbah={(baru) => store.ubah({ [kunci]: baru })}
        />
      }
    />
  );
}
