import { useState } from "react";
import { useCan } from "@/components/auth/Can";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { namaPasien } from "@/lib/antrean/papan/papan";
import { beriNomorFarmasi } from "@/lib/api/antrean/anjunganFarmasi";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import type { DataAntreanFarmasi } from "./useAntreanFarmasi";

export interface NomorResep {
  perKunjungan: ReadonlyMap<string, AntreanDTO>;
  bolehBeri: boolean;
  sibuk: string | null;
  onBeri: (antrean: AntreanDTO) => void;
}

export function useNomorResep({ perKunjungan, terima, muat }: DataAntreanFarmasi): NomorResep {
  const can = useCan();
  const [sibuk, setSibuk] = useState<string | null>(null);

  async function beri(antrean: AntreanDTO) {
    if (sibuk) return;
    setSibuk(antrean.id);
    try {
      const bernomor = await beriNomorFarmasi(antrean.kodebooking);
      terima(bernomor);
      toast.success(`Nomor farmasi ${bernomor.nomorFarmasi}`, `${namaPasien(bernomor)} masuk antrean farmasi`);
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
  };
}
