import { useMemo, useState } from "react";
import type { ObservationDTO } from "@/lib/schemas/observation";

export interface TargetKoreksi {
  aksi: "koreksi" | "batal";
  baris: ObservationDTO;
}

export interface AksiBaris {
  onKoreksi: (baris: ObservationDTO) => void;
  onBatalkan: (baris: ObservationDTO) => void;
}

export function useTargetKoreksi() {
  const [target, setTarget] = useState<TargetKoreksi | null>(null);
  const aksi = useMemo<AksiBaris>(() => ({
    onKoreksi: (baris) => setTarget({ aksi: "koreksi", baris }),
    onBatalkan: (baris) => setTarget({ aksi: "batal", baris }),
  }), []);
  return { target, aksi, tutup: () => setTarget(null) };
}
