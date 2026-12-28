import { LOKASI_FARMASI, tempatStok } from "@/lib/ruangan/tempatObat";

export const JENIS_LAYANAN = ["tindakan", "lab", "rad"] as const;
export const JENIS_FARMASI = ["obat", "bmhp"] as const;

export type JenisLayanan = (typeof JENIS_LAYANAN)[number];
export type JenisFarmasi = (typeof JENIS_FARMASI)[number];
export type JenisBaris = JenisLayanan | JenisFarmasi;

const HANYA_DI: Partial<Record<JenisBaris, readonly string[]>> = {
  lab: ["Laboratorium"],
  rad: ["Radiologi"],
  obat: LOKASI_FARMASI,
  bmhp: LOKASI_FARMASI,
};

const melayani = (tipeRuangan: string): boolean => tipeRuangan !== "Gudang" && !tempatStok(tipeRuangan);

export function berlakuDi(jenis: JenisBaris, tipeRuangan: string): boolean {
  return HANYA_DI[jenis]?.includes(tipeRuangan) ?? melayani(tipeRuangan);
}
