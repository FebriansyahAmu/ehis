import { useState } from "react";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jamDraf, lanjutkanBerwaktu, type Berwaktu } from "@/lib/draf/isianBerwaktu";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { useIsianDraf } from "./useIsianDraf";

export function useIsianBerwaktu<T extends Berwaktu>(jenis: JenisDraf<IsianBerdasar<T>>, subjek: string, kosong: T, sama: (a: T, b: T) => boolean) {
  const [pasang] = useState(() => lanjutkanBerwaktu<T>(jenis.baca(subjek)?.pada));
  const keadaan = useIsianDraf(jenis, subjek, kosong, { sama, pasang });
  const jamIsian = () => keadaan.isian.waktu ?? jamDraf(jenis.baca(subjek)?.pada);
  return { ...keadaan, jamIsian };
}
