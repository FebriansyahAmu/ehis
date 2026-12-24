import { useState, type ReactNode } from "react";
import { useCan } from "@/components/auth/Can";
import { strukFarmasi } from "@/components/cetakan/strukAntrean/isiStruk";
import { useCetakStruk } from "@/components/cetakan/strukAntrean/useCetakStruk";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { namaPasien, namaPoli } from "@/lib/antrean/papan/papan";
import { beriNomorFarmasi } from "@/lib/api/antrean/anjunganFarmasi";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import type { DataAntreanFarmasi } from "./useAntreanFarmasi";

export interface NomorResep {
  perKunjungan: ReadonlyMap<string, AntreanDTO>;
  bolehBeri: boolean;
  sibuk: string | null;
  onBeri: (antrean: AntreanDTO) => void;
  struk: ReactNode;
}

export function useNomorResep({ perKunjungan, terima, muat }: DataAntreanFarmasi): NomorResep {
  const can = useCan();
  const { cetakOtomatis } = useAturanApm();
  const { cetak, lembar } = useCetakStruk();
  const [sibuk, setSibuk] = useState<string | null>(null);

  function cetakNomor(a: AntreanDTO) {
    if (!a.nomorFarmasi || !a.pasien) return;
    const { nama, noRm } = a.pasien;
    cetak(strukFarmasi({ nomor: a.nomorFarmasi, nama, noRm, poli: namaPoli(a) }));
  }

  async function beri(antrean: AntreanDTO) {
    if (sibuk) return;
    setSibuk(antrean.id);
    try {
      const bernomor = await beriNomorFarmasi(antrean.kodebooking);
      terima(bernomor);
      toast.success(`Nomor farmasi ${bernomor.nomorFarmasi}`, `${namaPasien(bernomor)} masuk antrean farmasi`);
      if (cetakOtomatis) cetakNomor(bernomor);
    } catch (e) {
      toast.error("Nomor farmasi belum bisa diberikan", pesanGalat(e));
      void muat("perubahan");
    } finally {
      setSibuk(null);
    }
  }

  return {
    perKunjungan,
    bolehBeri: can("antrean.farmasi", "update"),
    sibuk,
    onBeri: (antrean) => void beri(antrean),
    struk: lembar,
  };
}
