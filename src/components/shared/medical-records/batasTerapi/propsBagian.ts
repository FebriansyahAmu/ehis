import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { IsianBatas } from "./isianBatas";

export interface PropsBagian {
  awalan: string;
  isian: IsianBatas;
  galat: GalatIsian;
  onUbah: (patch: Partial<IsianBatas>) => void;
}
