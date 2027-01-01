import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { KelompokUmur } from "@/lib/vital/batas";
import type { VitalTerkini } from "@/lib/vital/terkini";
import type { IsianVital } from "./isianVital";

export interface PropsIsian<T extends IsianVital> {
  id: string;
  isian: T;
  kelompok: KelompokUmur | null;
  galat: GalatIsian;
  terkini: VitalTerkini | null;
  onUbah: (perubahan: Partial<T>) => void;
}

export type PropsIsianVital = PropsIsian<IsianVital>;
