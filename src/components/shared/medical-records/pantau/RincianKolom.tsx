import type { ComponentProps } from "react";
import { PopoverRincian } from "./PopoverRincian";
import { RincianUkur } from "./RincianUkur";

export function RincianKolom({ baris, aksi, ...rincian }: ComponentProps<typeof RincianUkur>) {
  return (
    <PopoverRincian
      label={`Rincian pengukuran jam ${baris.jam}`}
      judul={`Pengukuran jam ${baris.jam}`}
      isi={baris.jam}
      className={baris.ditarik ? "text-slate-500 line-through" : "text-emerald-800"}
    >
      {(setelahTutup) => (
        <RincianUkur {...rincian} baris={baris} aksi={aksi && { onKoreksi: setelahTutup(aksi.onKoreksi), onBatalkan: setelahTutup(aksi.onBatalkan) }} />
      )}
    </PopoverRincian>
  );
}
