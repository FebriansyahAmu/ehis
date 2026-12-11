// Pembantu murni katalog penunjang: baca isian, label opsi, format angka, rentang normal, narasi.

import type {
  DefIsian, Isian, IsianAngka, KonteksPasien, Kategori, Nada, Opsi, Turunan,
} from "./katalogTipe";

const FMT: Record<number, Intl.NumberFormat> = {};
export function fmt(n: number, desimal = 0): string {
  FMT[desimal] ??= new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: desimal });
  return FMT[desimal].format(n);
}

export function angka(d: Isian, key: string): number | undefined {
  const v = d[key];
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function teks(d: Isian, key: string): string {
  const v = d[key];
  return typeof v === "string" ? v.trim() : "";
}

export function daftar(d: Isian, key: string): string[] {
  const v = d[key];
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function labelOpsi(opsi: Opsi[], v: string): string {
  return opsi.find((o) => o.v === v)?.label ?? v;
}

export function nadaOpsi(opsi: Opsi[], v: string): Nada | undefined {
  return opsi.find((o) => o.v === v)?.nada;
}

export function rentangNormal(def: IsianAngka, k: KonteksPasien) {
  return typeof def.normal === "function" ? def.normal(k) : def.normal;
}

/** Nada nilai angka terhadap rentang normal (undefined = tak ada rentang). */
export function nadaAngka(def: IsianAngka, v: number, k: KonteksPasien): Nada | undefined {
  const r = rentangNormal(def, k);
  if (!r) return undefined;
  if ((r.min !== undefined && v < r.min) || (r.max !== undefined && v > r.max)) return "waspada";
  return "normal";
}

export function teksRentang(def: IsianAngka, k: KonteksPasien): string | undefined {
  const r = rentangNormal(def, k);
  if (!r) return undefined;
  const s = def.satuan ? ` ${def.satuan}` : "";
  if (r.min !== undefined && r.max !== undefined) return `Normal ${fmt(r.min, 2)}–${fmt(r.max, 2)}${s}`;
  if (r.min !== undefined) return `Normal ≥ ${fmt(r.min, 2)}${s}`;
  if (r.max !== undefined) return `Normal ≤ ${fmt(r.max, 2)}${s}`;
  return undefined;
}

const URUT_NADA: Record<Nada, number> = { info: 0, normal: 1, waspada: 2, abnormal: 3, kritis: 4 };
export function nadaTerberat(nada: (Nada | undefined)[]): Nada | undefined {
  let hasil: Nada | undefined;
  for (const n of nada) if (n && (!hasil || URUT_NADA[n] > URUT_NADA[hasil])) hasil = n;
  return hasil;
}

/** Saran kategori kesan dari isian pilihan + nilai turunan. */
export function saranKategori(defs: DefIsian[], d: Isian, turunan: Turunan[], k: KonteksPasien): Kategori | null {
  const nada: (Nada | undefined)[] = turunan.map((t) => t.nada);
  let ada = turunan.length > 0;
  for (const def of defs) {
    if (def.tampil && !def.tampil(d)) continue;
    if (def.tipe === "pilih") {
      const v = teks(d, def.key);
      if (v) { ada = true; nada.push(nadaOpsi(def.opsi, v)); }
    } else if (def.tipe === "multi") {
      for (const v of daftar(d, def.key)) { ada = true; nada.push(nadaOpsi(def.opsi, v)); }
    } else if (def.tipe === "angka") {
      const v = angka(d, def.key);
      if (v !== undefined) { ada = true; nada.push(nadaAngka(def, v, k)); }
    }
  }
  if (!ada) return null;
  const berat = nadaTerberat(nada);
  if (berat === "kritis" || berat === "abnormal") return "abnormal";
  if (berat === "waspada") return "borderline";
  return "normal";
}

/** Gabung potongan narasi: buang kosong, akhiri kalimat dengan titik. */
export function kalimat(...bagian: (string | false | undefined | null)[]): string {
  const isi = bagian.filter((b): b is string => !!b && b.trim().length > 0).join(", ");
  return isi ? `${isi.charAt(0).toUpperCase()}${isi.slice(1)}.` : "";
}

/** "Label: a, b." — kosong bila tak ada bagian terisi. */
export function kalimatBerlabel(label: string, ...bagian: (string | false | undefined | null)[]): string {
  const isi = bagian.filter((b): b is string => !!b && b.trim().length > 0).join(", ");
  return isi ? `${label}: ${isi}.` : "";
}

export function paragraf(...k: string[]): string {
  return k.filter(Boolean).join(" ");
}

/** "label nilai satuan" untuk angka terisi. */
export function sebut(d: Isian, key: string, label: string, satuan = "", desimal = 0): string | undefined {
  const v = angka(d, key);
  return v === undefined ? undefined : `${label} ${fmt(v, desimal)}${satuan ? ` ${satuan}` : ""}`;
}

/** Huruf awal dikecilkan untuk dirangkai di tengah kalimat; singkatan (AV, LVH, PVC) dibiarkan. */
export function kecilAwal(s: string): string {
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

/** Awalan dibuang bila label sudah diawali kata yang sama ("irama " + "Irama junctional"). */
function denganAwalan(awalan: string, label: string): string {
  const kata = awalan.trim().split(/\s+/)[0]?.toLowerCase();
  return kata && label.toLowerCase().startsWith(`${kata} `) ? label : `${awalan}${label}`;
}

/** Label opsi terpilih (pilih) atau undefined. */
export function sebutPilih(d: Isian, key: string, opsi: Opsi[], awalan = ""): string | undefined {
  const v = teks(d, key);
  return v ? denganAwalan(awalan, kecilAwal(labelOpsi(opsi, v))) : undefined;
}

/** Label opsi terpilih (multi), dengan opsi eksklusif ditulis apa adanya. */
export function sebutMulti(d: Isian, key: string, opsi: Opsi[], awalan = ""): string | undefined {
  const v = daftar(d, key);
  return v.length ? denganAwalan(awalan, v.map((x) => kecilAwal(labelOpsi(opsi, x))).join(", ")) : undefined;
}

// ── Sadapan EKG (dipakai EKG & treadmill) ────────────────────────────────────
export const SADAPAN: Opsi[] = [
  "I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6", "V3R", "V4R", "V7", "V8", "V9",
].map((s) => ({ v: s, label: s }));

const REGION: { nama: string; sadapan: string[] }[] = [
  { nama: "inferior", sadapan: ["II", "III", "aVF"] },
  { nama: "septal", sadapan: ["V1", "V2"] },
  { nama: "anterior", sadapan: ["V3", "V4"] },
  { nama: "lateral", sadapan: ["I", "aVL", "V5", "V6"] },
  { nama: "posterior", sadapan: ["V7", "V8", "V9"] },
  { nama: "ventrikel kanan", sadapan: ["V3R", "V4R"] },
];

/** Region dinding jantung yang sadapannya terlibat (untuk narasi). */
export function regionSadapan(sadapan: string[]): string[] {
  return REGION.filter((r) => r.sadapan.some((s) => sadapan.includes(s))).map((r) => r.nama);
}

// Rantai sadapan bersebelahan (contiguous) — prekordial berurutan, ekstremitas per kelompok.
const RANTAI: string[][] = [
  ["V1", "V2", "V3", "V4", "V5", "V6"],
  ["V7", "V8", "V9"],
  ["V3R", "V4R"],
];
const KELOMPOK: string[][] = [["II", "III", "aVF"], ["I", "aVL"], ["V5", "V6", "I", "aVL"]];

/** Pasangan sadapan bersebelahan yang terlibat (≥ 2 sadapan contiguous). */
export function pasanganBersebelahan(sadapan: string[]): [string, string][] {
  const hasil: [string, string][] = [];
  for (const r of RANTAI) {
    for (let i = 0; i < r.length - 1; i++) if (sadapan.includes(r[i]) && sadapan.includes(r[i + 1])) hasil.push([r[i], r[i + 1]]);
  }
  for (const g of KELOMPOK) {
    const ada = g.filter((s) => sadapan.includes(s));
    for (let i = 0; i < ada.length - 1; i++) hasil.push([ada[i], ada[i + 1]]);
  }
  return hasil;
}
