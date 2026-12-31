import { kataDari } from "@/lib/alergi/ejaan";
import { RUTE_CFG } from "@/lib/master/obatMock";

const ZAT = new Map([
  ["norepinefrin", "Norepinefrin"],
  ["noradrenalin", "Norepinefrin"],
  ["epinefrin", "Epinefrin"],
  ["adrenalin", "Epinefrin"],
  ["vasopresin", "Vasopresin"],
  ["dopamin", "Dopamin"],
  ["dobutamin", "Dobutamin"],
  ["fenilefrin", "Fenilefrin"],
  ["milrinon", "Milrinon"],
]);

const BIUS_LOKAL = /kain$/;
const LEWAT_VENA: readonly string[] = ["IV", RUTE_CFG.IV.label];

export interface ObatDiresepkan {
  namaObat: string;
  rute: string | null;
}

function zatVasoaktif({ namaObat, rute }: ObatDiresepkan): string[] {
  if (rute !== null && !LEWAT_VENA.includes(rute)) return [];
  const kata = kataDari(namaObat);
  return kata.some((k) => BIUS_LOKAL.test(k)) ? [] : kata.flatMap((k) => ZAT.get(k) ?? []);
}

export const termasukVasoaktif = (obat: ObatDiresepkan): boolean => zatVasoaktif(obat).length > 0;

export const daftarVasoaktif = (obat: readonly ObatDiresepkan[]): string[] => [...new Set(obat.flatMap(zatVasoaktif))].sort();
