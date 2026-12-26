import { golonganDikenal } from "./cocokAlergi";
import { kataDari, kataPenanda, zatSama } from "./ejaan";

export interface ObatBernama {
  generik: string;
  dagang: string;
  zat: readonly { kode: string; nama: string }[];
}

interface ObatKamus {
  generik: string;
  kataGenerik: string[];
  merek: string[];
  zat: { kode: string; nama: string; kata: string[] }[];
}

export type KamusObat = readonly ObatKamus[];

export interface AlergenDikenal {
  zatAktif: string[];
  namaZat: string[];
  dikenali: boolean;
}

export function susunKamus(daftar: readonly ObatBernama[]): KamusObat {
  return daftar.map(({ generik, dagang, zat }) => {
    const kataGenerik = kataDari(generik);
    const berkata = zat.map((z) => ({ ...z, kata: kataDari(z.nama) }));
    const namaZat = new Set([...kataGenerik, ...berkata.flatMap((z) => z.kata)]);
    return { generik, kataGenerik, zat: berkata, merek: kataPenanda(kataDari(dagang)).filter((k) => !namaZat.has(k)) };
  });
}

function menurutKode(kode: readonly string[], kamus: KamusObat): AlergenDikenal {
  const nama = new Map(kamus.flatMap((o) => o.zat.map((z) => [z.kode, z.nama] as const)));
  return { zatAktif: [...kode], namaZat: kode.flatMap((k) => nama.get(k) ?? []), dikenali: true };
}

export function kenaliAlergen(allergen: string, kode: readonly string[], kamus: KamusObat): AlergenDikenal {
  if (kode.length > 0) return menurutKode(kode, kamus);
  const alergen = kataDari(allergen);
  const penanda = kataPenanda(alergen);
  const zat = new Map<string, string>();
  const lain = new Set<string>();
  let dikenali = golonganDikenal(alergen);
  for (const obat of kamus) {
    const bermerek = penanda.some((p) => obat.merek.some((m) => m.startsWith(p)));
    for (const z of obat.zat) if (bermerek || zatSama(alergen, z.kata)) zat.set(z.kode, z.nama);
    if (bermerek && obat.zat.length === 0) lain.add(obat.generik);
    dikenali ||= bermerek || zatSama(alergen, obat.kataGenerik);
  }
  return { zatAktif: [...zat.keys()], namaZat: [...zat.values(), ...lain], dikenali: dikenali || zat.size > 0 };
}
