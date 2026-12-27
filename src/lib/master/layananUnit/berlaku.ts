import { tempatStok } from "@/lib/ruangan/tempatObat";

export const JENIS_BARIS = ["tindakan", "lab", "rad"] as const;
export type JenisBaris = (typeof JENIS_BARIS)[number];

const HANYA_DI: Partial<Record<JenisBaris, string>> = { lab: "Laboratorium", rad: "Radiologi" };

export const melayani = (tipeRuangan: string): boolean => tipeRuangan !== "Gudang" && !tempatStok(tipeRuangan);

export function berlakuDi(jenis: JenisBaris, tipeRuangan: string): boolean {
  const khusus = HANYA_DI[jenis];
  return khusus ? tipeRuangan === khusus : melayani(tipeRuangan);
}
