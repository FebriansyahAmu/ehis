import { useCallback, useEffect, useSyncExternalStore } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { getIsiWilayah, type IsiWilayahDTO } from "@/lib/api/wilayah";
import { makeSimpananTetap, type PetaMuatan } from "@/lib/ingatan/simpananTetap";
import { indukKolom, jalurKode } from "@/lib/master/wilayah/kode";

export interface KolomWilayah {
  induk: string;
  data: IsiWilayahDTO | null;
  galat: string | null;
}

const simpanan = makeSimpananTetap<IsiWilayahDTO>((induk) => getIsiWilayah(induk || undefined));
const BELUM_ADA: PetaMuatan<IsiWilayahDTO> = {};
const petaServer = () => BELUM_ADA;

export function useJelajahWilayah(kode: string, awal: IsiWilayahDTO | null) {
  const peta = useSyncExternalStore(simpanan.langganan, simpanan.baca, petaServer);

  const lengkapi = useCallback(() => simpanan.lengkapi(indukKolom(kode).slice(awal ? 1 : 0)), [kode, awal]);
  useEffect(lengkapi, [lengkapi]);

  const kolom = indukKolom(kode).map((induk): KolomWilayah => {
    const muatan = peta[induk];
    return { induk, data: muatan?.data ?? (induk ? null : awal), galat: muatan?.galat ? pesanGalat(muatan.galat) : null };
  });
  const jalur = jalurKode(kode);
  const terpilih = jalur.map((k, i) => kolom[i].data?.anak.find((wilayah) => wilayah.kode === k));

  return {
    kolom,
    nama: jalur.map((k, i) => terpilih[i]?.nama ?? k),
    takDikenal: terpilih.some((wilayah, i) => !wilayah && kolom[i].data !== null),
    ulangi: lengkapi,
  };
}
