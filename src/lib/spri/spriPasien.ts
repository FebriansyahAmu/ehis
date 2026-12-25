import type { SpriDTO, SpriStatus } from "@/lib/schemas/disposisi/disposisi";

export const BELUM_DIPAKAI: readonly SpriStatus[] = ["MenungguRef", "Terbit"];
export const BERLAKU: readonly SpriStatus[] = [...BELUM_DIPAKAI, "Dikonsumsi"];

export const belumDipakai = ({ status }: Pick<SpriDTO, "status">): boolean => BELUM_DIPAKAI.includes(status);

type Bertaut = Pick<SpriDTO, "kunjunganId" | "riKunjunganId">;

export function spriPerKunjungan<T extends Bertaut>(terbaruDulu: readonly T[]): Record<string, T> {
  const hasil: Record<string, T> = {};
  for (const spri of terbaruDulu) {
    hasil[spri.kunjunganId] ??= spri;
    if (spri.riKunjunganId) hasil[spri.riKunjunganId] ??= spri;
  }
  return hasil;
}
