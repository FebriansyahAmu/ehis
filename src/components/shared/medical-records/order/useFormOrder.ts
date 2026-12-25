import { useState } from "react";
import { useAksi } from "@/hooks/useAksi";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { usePengiriman } from "@/hooks/usePengiriman";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { kirimSekali, lupakanPermintaan } from "@/lib/draf/kirimSekali";
import { selamaMengirim, umumkanTerkirim } from "@/lib/draf/pengiriman";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { pasangOrder, type BarisOrder, type IsianOrder } from "./isianOrder";

export function useFormOrder<T extends IsianOrder<BarisOrder>>(
  jenis: JenisDraf<IsianBerdasar<T>>,
  kunjunganId: string,
  kosong: T,
  sesudahKirim: (terkirim: T) => T = () => kosong,
) {
  const kunci = jenis.kunci(kunjunganId);
  const { isian, lanjutan, atur, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(jenis, kunjunganId, kosong, { pasang: pasangOrder });
  const { galat, jalankan, lupakanGalat } = useAksi();
  const [versiRiwayat, setVersiRiwayat] = useState(0);

  const kosongkan = (terkirim: T) => tandaiTersimpan(terkirim, sesudahKirim(terkirim));
  const pengiriman = usePengiriman<T>(kunci, kosongkan);
  useSaatBerubah(pengiriman, () => {
    if (pengiriman !== "mengirim") setVersiRiwayat((n) => n + 1);
  });

  const kirim = <I, H>(isi: I, simpan: (isi: I, idPermintaan: string) => Promise<H>, selesai: (hasil: H) => void) =>
    jalankan(async () => {
      const hasil = await selamaMengirim(kunci, () => kirimSekali(kunci, isi, simpan));
      if (!umumkanTerkirim(kunci, isian)) kosongkan(isian);
      selesai(hasil);
    });

  function ulang() {
    lupakanPermintaan(kunci);
    lupakanGalat();
    mulaiDari(kosong);
  }

  return {
    isian,
    lanjutan,
    mengirim: pengiriman === "mengirim",
    belumPasti: pengiriman === "belum-pasti",
    galat,
    versiRiwayat,
    atur,
    ubah,
    aturBaris: (perbarui: (items: T["items"]) => T["items"]) => atur((kini) => ({ ...kini, items: perbarui(kini.items) })),
    ulang,
    bersihkan: () => kosongkan(isian),
    kirim,
  };
}
