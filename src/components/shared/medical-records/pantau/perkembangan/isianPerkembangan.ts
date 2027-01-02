import type { CpptItemInput } from "@/lib/api/cppt/cppt";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { buildPayload, EMPTY_FORM } from "../../cppt/cpptForm";
import type { CPPTFieldKey } from "../../cpptShared";

export type IsianPerkembangan = Record<CPPTFieldKey, string>;

export const PERKEMBANGAN_KOSONG: IsianPerkembangan = { subjektif: "", objektif: "", asesmen: "", planning: "", instruksi: "" };

export const DRAF_PERKEMBANGAN = jenisDraf<IsianBerdasar<IsianPerkembangan>>("perkembangan-intensif", "Perkembangan pasien");

export function periksaPerkembangan(isian: IsianPerkembangan): GalatIsian {
  const kosong = Object.values(isian).every((teks) => !teks.trim());
  return kosong ? { subjektif: "Isi minimal satu bagian" } : {};
}

export const kirimanPerkembangan = (isian: IsianPerkembangan): CpptItemInput => buildPayload({ ...EMPTY_FORM, ...isian });

export function sisipkan(isi: string, teks: string): string {
  if (isi.includes(teks)) return isi;
  return isi.trim() ? `${isi.trimEnd()}\n${teks}` : teks;
}
