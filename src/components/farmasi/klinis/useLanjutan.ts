import { useId, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import type { HasilSimpan } from "@/components/shared/DialogIsian";
import { LanjutanKlinisInput, type LanjutanKlinisBody } from "@/lib/schemas/farmasi/klinis";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import { fokusMedan } from "@/lib/ui/fokusMedan";

const TANPA_GALAT: GalatIsian = {};

export const waktuKini = (): string => toLocalInputValue(new Date().toISOString());

export function useLanjutan<T extends { waktu: string }>(awal: () => T, susun: (isian: T) => object, onLanjut: (isi: LanjutanKlinisBody) => Promise<void>) {
  const uid = useId();
  const [isian, setIsian] = useState(awal);
  const [diperiksa, setDiperiksa] = useState(false);
  const hasil = LanjutanKlinisInput.safeParse({ ...susun(isian), waktu: localInputToIso(isian.waktu) ?? "" });
  const galat = galatIsian(hasil);

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    if (!hasil.success) {
      fokusMedan(uid, galat);
      return null;
    }
    return onLanjut(hasil.data).then(() => null, pesanGalat);
  }

  return { uid, isian, ubah: (perubahan: Partial<T>) => setIsian((lama) => ({ ...lama, ...perubahan })), galat: diperiksa ? galat : TANPA_GALAT, simpan };
}
