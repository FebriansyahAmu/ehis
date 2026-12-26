import { useEffect, useState } from "react";
import type { BuktiPetugasDTO } from "@/lib/schemas/petugas/petugasPilihan";

interface Tercatat {
  tujuan: string;
  bukti: BuktiPetugasDTO;
}

export function useBuktiPetugas(tujuan: string) {
  const [tercatat, setTercatat] = useState<Tercatat | null>(null);

  useEffect(() => {
    if (!tercatat) return;
    const habis = window.setTimeout(() => setTercatat(null), Math.max(Date.parse(tercatat.bukti.sampai) - Date.now(), 0));
    return () => window.clearTimeout(habis);
  }, [tercatat]);

  return {
    bukti: tercatat?.tujuan === tujuan ? tercatat.bukti : null,
    catat: (bukti: BuktiPetugasDTO | null) => setTercatat(bukti && { tujuan, bukti }),
  };
}
