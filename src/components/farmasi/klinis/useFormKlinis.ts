import { useId, useState } from "react";
import { useAksi } from "@/hooks/useAksi";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import type { JenisCatatan } from "@/lib/farmasi/klinis/katalog";
import { CatatanKlinisInput, type BodyUntuk } from "@/lib/schemas/farmasi/klinis";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import { fokusMedan } from "@/lib/ui/fokusMedan";
import { saringObat, type IsianBerobat } from "./isianObat";
import type { AlatForm } from "./PaneKlinis";

const TANPA_GALAT: GalatIsian = {};

export function useFormKlinis<T extends IsianBerobat, J extends JenisCatatan>({ data, onSimpan, onTutup }: AlatForm<J>, { draf, kosong, susun }: {
  draf: JenisDraf<IsianBerdasar<T>>;
  kosong: T;
  susun: (isian: T) => unknown;
}) {
  const uid = useId();
  const { isian: tersimpan, lanjutan, berubah, atur, ubah, mulaiDari } = useIsianDraf(draf, data.kunjunganId, kosong);
  const isian = saringObat(tersimpan, data.obat);
  const [diperiksa, setDiperiksa] = useState(false);
  const { memproses, galat: galatKirim, jalankan } = useAksi();
  const hasil = CatatanKlinisInput.safeParse(susun(isian));
  const galat = galatIsian(hasil);

  async function simpan() {
    setDiperiksa(true);
    if (!hasil.success) {
      fokusMedan(uid, galat);
      return;
    }
    if (await jalankan(() => onSimpan(hasil.data as BodyUntuk<J>))) mulaiDari(kosong);
  }

  function ulang() {
    setDiperiksa(false);
    mulaiDari(kosong);
  }

  function tutup() {
    mulaiDari(kosong);
    onTutup();
  }

  return { uid, isian, atur, ubah, lanjutan, berubah, galat: diperiksa ? galat : TANPA_GALAT, galatKirim, memproses, simpan, ulang, tutup };
}

export type FormKlinisState = Pick<ReturnType<typeof useFormKlinis>, "uid" | "lanjutan" | "berubah" | "galatKirim" | "memproses" | "simpan" | "ulang" | "tutup">;
