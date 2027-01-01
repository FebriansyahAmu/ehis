import { createContext, useContext } from "react";
import type { VentilatorLembarDTO } from "@/lib/schemas/intensif/pantau";

export interface KeadaanVentilator extends VentilatorLembarDTO {
  beratPrediksi: number | null;
  onBukaVentilator?: () => void;
}

const Konteks = createContext<KeadaanVentilator | null>(null);

export const KonteksVentilator = Konteks.Provider;
export const useKeadaanVentilator = (): KeadaanVentilator | null => useContext(Konteks);
