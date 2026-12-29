import { useSearchParams } from "next/navigation";
import { kataDicari } from "@/hooks/useKataCari";
import { tambahRiwayatUrl } from "@/hooks/useParamUrl";
import { BATAS_CARI_WILAYAH } from "@/lib/master/wilayah/cari";
import { indukKode, kodeWilayahSah, tingkatKode, TINGKAT, TINGKAT_TERDALAM, type Tingkat } from "@/lib/master/wilayah/kode";

export interface AlamatWilayah {
  kode: string;
  cari: string;
  tingkat: Tingkat | null;
  di: string | null;
}

export const LINGKUP_SINI = "sini";

export const lingkupCari = (kode: string): string => (tingkatKode(kode) === TINGKAT_TERDALAM ? indukKode(kode) : kode);

export function useAlamatWilayah(): AlamatWilayah {
  const param = useSearchParams();
  const mentah = param.get("kode");
  const kode = kodeWilayahSah(mentah) ? mentah : "";
  return {
    kode,
    cari: kataDicari(param.get("cari") ?? "", BATAS_CARI_WILAYAH),
    tingkat: TINGKAT.find((t) => String(t) === param.get("tingkat")) ?? null,
    di: (param.get("lingkup") === LINGKUP_SINI && lingkupCari(kode)) || null,
  };
}

export const bukaWilayah = (kode: string): void => tambahRiwayatUrl({ kode: kode || null, cari: null, tingkat: null, lingkup: null });
