import { useState, type ReactNode } from "react";
import { useCan } from "@/components/auth/Can";
import { strukFarmasi } from "@/components/cetakan/strukAntrean/isiStruk";
import { useCetakStruk } from "@/components/cetakan/strukAntrean/useCetakStruk";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { namaPoli } from "@/lib/antrean/papan/papan";
import { beriNomorFarmasi } from "@/lib/api/antrean/anjunganFarmasi";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";

export interface BeriNomor {
  bolehBeri: boolean;
  sibuk: string | null;
  beri: (antrean: AntreanDTO) => Promise<AntreanDTO>;
  struk: ReactNode;
}

interface Opsi {
  onTerbit: (bernomor: AntreanDTO) => void;
  onGagal?: () => void;
}

export function useBeriNomor({ onTerbit, onGagal }: Opsi): BeriNomor {
  const can = useCan();
  const { cetakOtomatis } = useAturanApm();
  const { cetak, lembar } = useCetakStruk();
  const [sibuk, setSibuk] = useState<string | null>(null);

  function cetakNomor(a: AntreanDTO) {
    if (!a.nomorFarmasi || !a.pasien) return;
    const { nama, noRm } = a.pasien;
    cetak(strukFarmasi({ nomor: a.nomorFarmasi, nama, noRm, poli: namaPoli(a) }));
  }

  async function beri(antrean: AntreanDTO): Promise<AntreanDTO> {
    setSibuk(antrean.id);
    try {
      const bernomor = await beriNomorFarmasi(antrean.kodebooking);
      onTerbit(bernomor);
      if (cetakOtomatis) cetakNomor(bernomor);
      return bernomor;
    } catch (e) {
      onGagal?.();
      throw e;
    } finally {
      setSibuk(null);
    }
  }

  return { bolehBeri: can("antrean.farmasi", "update"), sibuk, beri, struk: lembar };
}
