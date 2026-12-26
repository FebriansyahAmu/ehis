export interface AlergiObatRef {
  allergen: string;
  reactions: string[];
  severity?: "Ringan" | "Sedang" | "Berat";
  bzaKode?: string;
}

export type DasarCocok = "zat" | "golongan";

export interface AlergiCocok<T extends AlergiObatRef = AlergiObatRef> {
  alergi: T;
  dasar: DasarCocok;
}

const GOLONGAN: readonly (readonly string[])[] = [
  [
    "penisilin", "penicillin", "amoxicillin", "amoksisilin", "amoxiclav", "ampicillin", "ampisilin", "cloxacillin", "kloksasilin",
    "flukloksasilin", "piperacillin", "piperasilin",
  ],
  ["sulfa", "sulfonamida", "sulfonamide", "cotrimoxazole", "kotrimoksazol"],
  [
    "nsaid", "oains", "aspirin", "asetosal", "acetylsalicylic", "asetilsalisilat", "ibuprofen", "ketorolac", "ketorolak", "diclofenac",
    "diklofenak", "mefenamat", "mefenamic", "piroxicam", "piroksikam", "meloxicam", "meloksikam", "ketoprofen", "naproxen", "naproksen",
  ],
];

const HURUF_PENANDA = 4;

const KATA_UMUM = new Set([
  "alergi", "obat", "golongan", "jenis", "riwayat", "semua", "turunan", "antibiotik", "vitamin",
  "asam", "acid", "natrium", "sodium", "kalium", "potassium", "kalsium", "calcium", "magnesium", "fosfat", "phosphate", "klorida", "chloride",
  "sitrat", "citrate", "maleat", "maleate", "tartrat", "tartrate", "human",
  "tablet", "kapsul", "kaplet", "sirup", "suspensi", "injeksi", "infus", "cairan", "salep", "krim", "tetes", "inhaler", "forte",
]);

const GARAM_SULFAT = /sul(f|ph)(at|ate|it|ite)$/;

const kataDari = (teks: string): string[] => teks.toLowerCase().replace(/\(.*?\)/g, " ").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const kataPenanda = (kata: readonly string[]): string[] =>
  kata.filter((k) => k.length >= HURUF_PENANDA && !KATA_UMUM.has(k) && !GARAM_SULFAT.test(k));

function zatSama(alergen: readonly string[], obat: readonly string[]): boolean {
  const penanda = kataPenanda(alergen);
  if (penanda.length === 0) return alergen.length > 0 && alergen.every((k) => obat.includes(k));
  const zat = kataPenanda(obat);
  return penanda.some((p) => zat.some((k) => k.startsWith(p)));
}

const dalamGolongan = (kata: readonly string[], golongan: readonly string[]): boolean =>
  kataPenanda(kata).some((k) => golongan.some((zat) => k.includes(zat)));

function dasarCocok(obat: { nama: string; zatAktif?: readonly string[] }, { allergen, bzaKode }: AlergiObatRef): DasarCocok | null {
  if (bzaKode && obat.zatAktif?.includes(bzaKode)) return "zat";
  const [alergen, nama] = [kataDari(allergen), kataDari(obat.nama)];
  if (zatSama(alergen, nama)) return "zat";
  return GOLONGAN.some((g) => dalamGolongan(alergen, g) && dalamGolongan(nama, g)) ? "golongan" : null;
}

export function alergiObat<T extends AlergiObatRef>(
  obat: { nama: string; zatAktif?: readonly string[] }, daftar: readonly T[],
): AlergiCocok<T>[] {
  return daftar
    .flatMap((alergi) => {
      const dasar = dasarCocok(obat, alergi);
      return dasar ? [{ alergi, dasar }] : [];
    })
    .sort((a, b) => Number(b.dasar === "zat") - Number(a.dasar === "zat"));
}

export const matchAlergiObatRef = (nama: string, daftar: readonly AlergiObatRef[], zatAktif?: readonly string[]): AlergiObatRef | null =>
  alergiObat({ nama, zatAktif }, daftar)[0]?.alergi ?? null;

export function mergeAlergiRefs(...daftar: readonly AlergiObatRef[][]): AlergiObatRef[] {
  const menurutNama = new Map<string, AlergiObatRef>();
  for (const alergi of daftar.flat()) {
    const kunci = alergi.allergen.trim().toLowerCase();
    if (kunci && !menurutNama.has(kunci)) menurutNama.set(kunci, alergi);
  }
  return [...menurutNama.values()];
}
