import { useCallback, useState } from "react";
import { pasangPerubahan, samaIsi, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { useCatatDraf } from "./useCatatDraf";

export interface LanjutanIsian {
  pada: number;
  dasarBerubah: boolean;
}

interface OpsiIsian<T> {
  terkunci?: boolean;
  sama?: (a: T, b: T) => boolean;
  pasang?: (isi: IsianBerdasar<T>, terbaru: T) => T;
}

interface KeadaanIsian<T> {
  isi: IsianBerdasar<T>;
  pada?: number;
}

export function useIsianDraf<T extends object>(
  jenis: JenisDraf<IsianBerdasar<T>>,
  subjek: string,
  terbaru: T,
  { terkunci = false, sama = samaIsi, pasang = pasangPerubahan }: OpsiIsian<T> = {},
) {
  const [draf] = useState(() => jenis.baca(subjek));
  const [{ isi, pada }, setKeadaan] = useState<KeadaanIsian<T>>(() => ({
    isi: { dasar: terbaru, isian: draf ? pasang(draf.isi, terbaru) : terbaru },
    pada: draf?.pada,
  }));
  const [lanjutan, setLanjutan] = useState<LanjutanIsian | null>(
    () => draf && { pada: draf.pada, dasarBerubah: !sama(draf.isi.dasar, terbaru) },
  );
  const berubah = !terkunci && !sama(isi.isian, isi.dasar);

  useCatatDraf(jenis, subjek, isi, terkunci ? "belum-siap" : berubah ? "berubah" : "tetap", pada);

  const atur = useCallback((perbarui: (kini: T) => T) => {
    const saat = Date.now();
    setKeadaan((k) => ({ isi: { ...k.isi, isian: perbarui(k.isi.isian) }, pada: saat }));
  }, []);

  const ubah = useCallback((perubahan: Partial<T>) => atur((kini) => ({ ...kini, ...perubahan })), [atur]);

  function gantiDasar(dasar: T) {
    setKeadaan((k) => ({ ...k, isi: { dasar, isian: pasang(k.isi, dasar) } }));
  }

  function mulaiDari(dasar: T) {
    jenis.buang(subjek);
    setKeadaan({ isi: { dasar, isian: dasar } });
    setLanjutan(null);
  }

  function tandaiTersimpan(terkirim: T, tersimpan: T = terkirim) {
    const tertahan = jenis.baca(subjek);
    if (tertahan && sama(tertahan.isi.isian, terkirim)) jenis.buang(subjek);
    setKeadaan((k) => ({
      ...k,
      isi: { dasar: tersimpan, isian: pasang({ dasar: terkirim, isian: k.isi.isian }, tersimpan) },
    }));
    setLanjutan(null);
  }

  return {
    isian: terkunci ? isi.dasar : isi.isian,
    dasar: isi.dasar,
    berubah,
    lanjutan: berubah ? lanjutan : null,
    atur,
    ubah,
    gantiDasar,
    mulaiDari,
    tandaiTersimpan,
  };
}
