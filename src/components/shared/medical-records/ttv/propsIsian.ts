import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { KelompokUmur } from "@/lib/vital/batas";
import type { VitalTerkini } from "@/lib/vital/terkini";
import type { IsianVital } from "./isianVital";

export interface PropsIsianVital {
  id: string;
  isian: IsianVital;
  kelompok: KelompokUmur | null;
  galat: GalatIsian;
  terkini: VitalTerkini | null;
  onUbah: (perubahan: Partial<IsianVital>) => void;
}
