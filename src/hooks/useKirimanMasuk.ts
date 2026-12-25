import { useEffect } from "react";
import { lupakanPermintaan, permintaanTertunda } from "@/lib/draf/kirimSekali";

export function useKirimanMasuk(
  kunci: string | null,
  sudahTersimpan: (idPermintaan: string) => boolean,
  saatMasuk: (dikirimPada: number) => void,
) {
  useEffect(() => {
    const kiriman = kunci && permintaanTertunda(kunci);
    if (!kiriman || !sudahTersimpan(kiriman.id)) return;
    lupakanPermintaan(kunci);
    saatMasuk(kiriman.pada);
  });
}
