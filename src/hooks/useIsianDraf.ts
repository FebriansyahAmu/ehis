import { useState } from "react";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { useCatatDraf } from "./useCatatDraf";

export function useIsianDraf<T>(jenis: JenisDraf<T>, subjek: string, kosong: T, terkunci: boolean) {
  const [draf] = useState(() => jenis.baca(subjek));
  const [isian, setIsian] = useState(draf?.isi ?? kosong);
  const [tersimpan, setTersimpan] = useState(kosong);
  const [pada, setPada] = useState(draf?.pada ?? null);
  const berubah = JSON.stringify(isian) !== JSON.stringify(tersimpan);

  useCatatDraf(jenis, subjek, isian, terkunci ? "belum-siap" : berubah ? "berubah" : "tetap");

  function selesai(sisa: T) {
    jenis.buang(subjek);
    setIsian(sisa);
    setTersimpan(sisa);
    setPada(null);
  }

  return {
    isian,
    ubah: (perubahan: Partial<T>) => setIsian((kini) => ({ ...kini, ...perubahan })),
    lanjutanDari: berubah && !terkunci ? pada : null,
    tandaiTersimpan: () => selesai(isian),
    kosongkan: () => selesai(kosong),
  };
}
