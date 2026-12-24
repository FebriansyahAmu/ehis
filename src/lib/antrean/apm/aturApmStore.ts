"use client";

import {
  bacaTersimpan,
  makeSimpananPerangkat,
  uraikanJson,
  useSimpananPerangkat,
} from "@/lib/ui/simpananPerangkat";

export const LEBAR_KERTAS = [58, 80] as const;
export type LebarKertas = (typeof LEBAR_KERTAS)[number];

export const KAMERA = ["mati", "depan", "belakang"] as const;
export type PilihanKamera = (typeof KAMERA)[number];
export type ArahKamera = Exclude<PilihanKamera, "mati">;

export interface AturanApm {
  cetakOtomatis: boolean;
  lebar: LebarKertas;
  kamera: PilihanKamera;
}

export const ATURAN_APM_BAWAAN: AturanApm = { cetakOtomatis: true, lebar: 80, kamera: "depan" };

const KUNCI = "ehis.apm.atur.v2";
const KUNCI_V1 = "ehis.apm.atur.v1";

export function bacaAturanApm(mentah: string | null): AturanApm {
  const isi = uraikanJson(mentah);
  return {
    cetakOtomatis: isi.cetakOtomatis !== false,
    lebar: LEBAR_KERTAS.find((l) => l === isi.lebar) ?? ATURAN_APM_BAWAAN.lebar,
    kamera: KAMERA.find((k) => k === isi.kamera) ?? ATURAN_APM_BAWAAN.kamera,
  };
}

const lebarDariV1 = (): AturanApm => ({
  ...ATURAN_APM_BAWAAN,
  lebar: bacaAturanApm(bacaTersimpan(KUNCI_V1)).lebar,
});

const simpanan = makeSimpananPerangkat(KUNCI, (mentah) =>
  mentah === null ? lebarDariV1() : bacaAturanApm(mentah),
);

export const ubahAturanApm = simpanan.ubah;

export function useAturanApm(): AturanApm {
  return useSimpananPerangkat(simpanan, ATURAN_APM_BAWAAN);
}
