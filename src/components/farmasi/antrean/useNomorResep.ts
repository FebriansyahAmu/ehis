import { pesanGalat } from "@/components/shared/GalatMuat";
import { namaPasien } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import type { DataAntreanFarmasi } from "./useAntreanFarmasi";
import { useBeriNomor, type BeriNomor } from "./useBeriNomor";

export interface NomorResep extends BeriNomor {
  perKunjungan: ReadonlyMap<string, AntreanDTO>;
  onBeri: (antrean: AntreanDTO) => void;
}

export function useNomorResep({ perKunjungan, terima, muat }: DataAntreanFarmasi): NomorResep {
  const nomor = useBeriNomor({ onTerbit: terima, onGagal: () => void muat("perubahan") });

  async function beriDariKartu(antrean: AntreanDTO) {
    if (nomor.sibuk) return;
    try {
      const bernomor = await nomor.beri(antrean);
      toast.success(`Nomor farmasi ${bernomor.nomorFarmasi}`, `${namaPasien(bernomor)} masuk antrean farmasi`);
    } catch (e) {
      toast.error("Nomor farmasi belum bisa diberikan", pesanGalat(e));
    }
  }

  return { ...nomor, perKunjungan, onBeri: (antrean) => void beriDariKartu(antrean) };
}
