export const VOLUME_TERBANYAK = 20_000;

const BISA_NOL: readonly string[] = ["Urine", "Drainase"];

export function galatVolume(kategori: string, volume: number): string | null {
  if (!Number.isInteger(volume)) return "Volume harus bilangan bulat";
  if (volume === 0 && !BISA_NOL.includes(kategori)) return "Kosongkan bila tidak ada";
  return volume >= 0 && volume <= VOLUME_TERBANYAK ? null : "Volume tidak wajar";
}
