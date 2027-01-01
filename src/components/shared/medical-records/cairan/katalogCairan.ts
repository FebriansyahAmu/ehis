import type { IOKategori, IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";

interface Kategori {
  nilai: IOKategori;
  label: string;
  jenis: readonly string[];
}

export const KATEGORI: Record<IOTipe, readonly Kategori[]> = {
  intake: [
    { nilai: "Oral", label: "Minum atau makan cair", jenis: ["Minum", "Makan cair", "Susu atau formula"] },
    { nilai: "IV", label: "Cairan infus", jenis: ["NaCl 0,9%", "Ringer laktat", "Dekstrosa 5%", "Dekstrosa 10%", "Albumin 20%", "Norepinefrin", "Dobutamin", "Antibiotik IV"] },
    { nilai: "NGT", label: "Lewat NGT", jenis: ["Formula enteral", "Air atau oralit", "Obat lewat NGT"] },
    { nilai: "Transfusi", label: "Transfusi", jenis: ["PRC", "FFP", "Trombosit", "Whole blood"] },
    { nilai: "Lainnya", label: "Lainnya", jenis: [] },
  ],
  output: [
    { nilai: "Urine", label: "Urine", jenis: ["Kateter Foley", "Spontan"] },
    { nilai: "Drainase", label: "Drainase", jenis: ["NGT", "WSD", "Drain bedah", "CVC"] },
    { nilai: "Feses", label: "Feses", jenis: ["Spontan", "Enema", "Kolostomi"] },
    { nilai: "Muntah", label: "Muntah", jenis: ["Spontan", "Aspirasi NGT"] },
    { nilai: "Perdarahan", label: "Perdarahan", jenis: ["Perdarahan aktif", "Luka operasi", "Hematuria"] },
    { nilai: "Lainnya", label: "Lainnya", jenis: [] },
  ],
};

export const ARAH: Record<IOTipe, string> = { intake: "Masuk", output: "Keluar" };

export const labelKategori = (tipe: IOTipe, nilai: IOKategori): string =>
  KATEGORI[tipe].find((k) => k.nilai === nilai)?.label ?? nilai;

export const mL = (n: number): string => `${n.toLocaleString("id-ID")} mL`;

export function bertanda(n: number): string {
  const angka = Math.abs(n).toLocaleString("id-ID");
  if (n === 0) return angka;
  return n > 0 ? `+${angka}` : `−${angka}`;
}

export const selisihMl = (n: number): string => `${bertanda(n)} mL`;

export const tulisIwl = (iwl: number | null): string => (iwl === null ? "Belum diketahui" : mL(iwl));
