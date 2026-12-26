const UBAHAN: readonly [RegExp, string][] = [
  [/x/g, "ks"], [/ph/g, "f"], [/th/g, "t"], [/ch/g, "k"], [/qu/g, "k"], [/y/g, "i"],
  [/c(?=[ei])/g, "s"], [/c/g, "k"], [/(\p{L})\1/gu, "$1"], [/(?<=\p{L}{3})e$/u, ""],
];

export function ejaanBaku(kata: string): string {
  const kecil = kata.toLowerCase();
  return kecil.length < 3 ? kecil : UBAHAN.reduce((hasil, [pola, pengganti]) => hasil.replace(pola, pengganti), kecil);
}

const HURUF_PENANDA = 4;

const KATA_UMUM = new Set([
  "alergi", "obat", "golongan", "jenis", "riwayat", "semua", "turunan", "antibiotik", "vitamin",
  "asam", "acid", "natrium", "sodium", "kalium", "potassium", "kalsium", "calcium", "magnesium", "fosfat", "phosphate", "klorida", "chloride",
  "sitrat", "citrate", "maleat", "maleate", "tartrat", "tartrate", "human",
  "tablet", "kapsul", "kaplet", "sirup", "suspensi", "injeksi", "infus", "cairan", "salep", "krim", "tetes", "inhaler", "forte",
].map(ejaanBaku));

const GARAM_SULFAT = /sulf(at|it)$/;

export const kataDari = (teks: string): string[] =>
  teks.replace(/\(.*?\)/g, " ").split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(ejaanBaku);

export const kataPenanda = (kata: readonly string[]): string[] =>
  kata.filter((k) => k.length >= HURUF_PENANDA && !KATA_UMUM.has(k) && !GARAM_SULFAT.test(k));

export function zatSama(alergen: readonly string[], obat: readonly string[]): boolean {
  const penanda = kataPenanda(alergen);
  if (penanda.length === 0) return alergen.length > 0 && alergen.every((k) => obat.includes(k));
  const zat = kataPenanda(obat);
  return penanda.some((p) => zat.some((k) => k.startsWith(p)));
}
