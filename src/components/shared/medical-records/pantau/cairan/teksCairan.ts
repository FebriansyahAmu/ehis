import type { BelumTercatat } from "@/lib/cairan/terapiMasuk";
import type { LajuUrineDTO } from "@/lib/schemas/intensif/cairan";
import { angkaVital } from "@/lib/vital/bacaan";
import { mL } from "../../cairan/katalogCairan";

const jam = (lama: number): string => `${Math.max(1, lama)} jam`;

export const tulisLaju = ({ perKgJam }: LajuUrineDTO): string => angkaVital(perKgJam) ?? "";

export const artiLaju = ({ jam: lama, kurang, kurangJam }: LajuUrineDTO): string =>
  kurang ? `Kurang dari 0,5 selama ${jam(Math.floor(kurangJam))} berturut-turut` : `Rata-rata ${jam(Math.round(lama))} sejak catatan urine sebelumnya`;

export function tulisBelumTercatat(belum: BelumTercatat): string {
  if (belum.jenis === "Obat") return `Volume cairan obat infus belum diisi: ${belum.nama.join(", ")}.`;
  const { jenis, diberikan, tercatat } = belum;
  const sudah = tercatat > 0 ? `baru ${mL(tercatat)} yang tercatat` : "belum ada yang tercatat";
  if (jenis === "Infus") return `Infus yang masuk sekitar ${mL(diberikan ?? 0)} menurut kecepatannya, ${sudah}.`;
  return diberikan === null ? `Transfusi sudah selesai, ${sudah}.` : `Transfusi ${mL(diberikan)} sudah selesai, ${sudah}.`;
}
