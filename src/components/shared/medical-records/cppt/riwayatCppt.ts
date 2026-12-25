import type { CpptIsiDTO, CpptRiwayatDTO } from "@/lib/schemas/cppt/cppt";
import { areasFor } from "../cpptShared";

export interface BagianBerubah {
  label: string;
  sebelum: string;
  sesudah: string;
}

export interface PerubahanCatatan extends CpptRiwayatDTO {
  bagian: BagianBerubah[];
}

const MEDAN = [
  ["jenisCatatan", "Jenis catatan"],
  ["subjektif", "Subjektif"],
  ["objektif", "Objektif"],
  ["asesmen", "Asesmen"],
  ["planning", "Planning"],
  ["instruksi", "Instruksi"],
  ["tbakPemberi", "Pemberi instruksi"],
  ["tbakMetode", "Metode"],
] as const satisfies readonly (readonly [keyof CpptIsiDTO, string])[];

function bagianBerubah(sebelum: CpptIsiDTO, sesudah: CpptIsiDTO): BagianBerubah[] {
  const area = areasFor(sesudah.jenisCatatan);
  return MEDAN.filter(([medan]) => sebelum[medan] !== sesudah[medan]).map(([medan, label]) => ({
    label: area.find((a) => a.key === medan)?.label ?? label,
    sebelum: sebelum[medan] ?? "",
    sesudah: sesudah[medan] ?? "",
  }));
}

export const susunPerubahan = (terbaruDulu: readonly CpptRiwayatDTO[], kini: CpptIsiDTO): PerubahanCatatan[] =>
  terbaruDulu.map((r, i) => ({ ...r, bagian: bagianBerubah(r.isi, terbaruDulu[i - 1]?.isi ?? kini) }));
