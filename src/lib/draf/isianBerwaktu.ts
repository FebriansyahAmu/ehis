import { toLocalInputValue } from "@/lib/time/localTime";
import type { IsianBerdasar } from "./gabungIsian";

export interface Berwaktu {
  waktu: string | null;
}

export const jamDraf = (pada: number | undefined): string | null => (pada ? toLocalInputValue(new Date(pada).toISOString()) : null);

export const lanjutkanBerwaktu = <T extends Berwaktu>(ditinggalPada: number | undefined) => ({ isian }: IsianBerdasar<T>): T => ({
  ...isian,
  waktu: isian.waktu ?? jamDraf(ditinggalPada),
});
