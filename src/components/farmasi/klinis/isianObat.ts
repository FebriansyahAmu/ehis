import type { FarmasiKlinisDTO } from "@/lib/schemas/farmasi/klinis";

export interface IsianBerobat {
  obat: string[] | string | null;
}

export function saringObat<T extends IsianBerobat>(isian: T, tersedia: FarmasiKlinisDTO["obat"]): T {
  const ada = (id: string) => tersedia.some((o) => o.resepItemId === id);
  const { obat } = isian;
  if (Array.isArray(obat)) return obat.every(ada) ? isian : { ...isian, obat: obat.filter(ada) };
  return obat === null || ada(obat) ? isian : { ...isian, obat: null };
}
