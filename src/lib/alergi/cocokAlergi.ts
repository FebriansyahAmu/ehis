import { kataDari, kataPenanda, zatSama } from "./ejaan";

export interface AlergiObatRef {
  allergen: string;
  reactions: string[];
  severity?: "Ringan" | "Sedang" | "Berat";
  zatAktif?: readonly string[];
  namaZat?: readonly string[];
  dikenali?: boolean;
}

export type DasarCocok = "zat" | "golongan";

export interface AlergiCocok<T extends AlergiObatRef = AlergiObatRef> {
  alergi: T;
  dasar: DasarCocok;
}

const GOLONGAN: readonly (readonly string[])[] = [
  ["penisilin", "amoksisilin", "amoksiklav", "ampisilin", "kloksasilin", "piperasilin"],
  ["sulfa", "sulfonamid", "kotrimoksazol"],
  [
    "nsaid", "oains", "aspirin", "asetosal", "asetilsalisil", "ibuprofen", "ketorolak", "diklofenak",
    "mefenam", "piroksikam", "meloksikam", "ketoprofen", "naproksen",
  ],
];

const dalamGolongan = (kata: readonly string[], golongan: readonly string[]): boolean =>
  kataPenanda(kata).some((k) => golongan.some((zat) => k.includes(zat)));

export const golonganDikenal = (kata: readonly string[]): boolean => GOLONGAN.some((g) => dalamGolongan(kata, g));

function dasarCocok(
  obat: { nama: string; zatAktif?: readonly string[] }, { allergen, zatAktif = [], namaZat = [] }: AlergiObatRef,
): DasarCocok | null {
  if (zatAktif.some((kode) => obat.zatAktif?.includes(kode))) return "zat";
  const nama = kataDari(obat.nama);
  const sebutan = [allergen, ...namaZat].map(kataDari);
  if (sebutan.some((s) => zatSama(s, nama))) return "zat";
  return GOLONGAN.some((g) => dalamGolongan(nama, g) && sebutan.some((s) => dalamGolongan(s, g))) ? "golongan" : null;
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
