// Registri form penunjang + validasi isian (dipakai Service server & UI). Murni, tanpa I/O.

import type { DefIsian, FormPenunjang, Isian, KolomTabel, KonteksPasien, Nilai, NilaiBaris } from "./katalogTipe";
import { saranKategori } from "./bantu";
import { FORM_EKG } from "./ekg";
import { FORM_SPIROMETRI } from "./spirometri";
import { FORM_EEG } from "./eeg";
import { FORM_EMG } from "./emg";
import { FORM_AUDIOMETRI } from "./audiometri";
import { FORM_EKOKARDIOGRAFI } from "./ekokardiografi";
import { FORM_TREADMILL } from "./treadmill";

export * from "./katalogTipe";

const FORM_LAINNYA: FormPenunjang = {
  jenis: "Lainnya",
  judul: "Pemeriksaan lainnya",
  singkat: "Lainnya",
  deskripsi: "Penunjang bedside lain tanpa form baku — tulis temuan & interpretasi di narasi hasil.",
  acuan: [],
  seksi: [],
  hitung: () => [],
  ringkas: () => "",
};

/** Urutan tampil. Nilai `jenis` = nilai kolom DB (kompatibel data lama). */
export const FORM_PENUNJANG: FormPenunjang[] = [
  FORM_EKG, FORM_SPIROMETRI, FORM_EEG, FORM_EMG, FORM_AUDIOMETRI, FORM_EKOKARDIOGRAFI, FORM_TREADMILL, FORM_LAINNYA,
];

export function formUntuk(jenis: string): FormPenunjang | undefined {
  return FORM_PENUNJANG.find((f) => f.jenis === jenis);
}

export function semuaIsian(form: FormPenunjang): DefIsian[] {
  return form.seksi.flatMap((s) => s.isian);
}

/** Kategori saran + nilai turunan + narasi untuk satu form. */
export function evaluasi(form: FormPenunjang, isian: Isian, k: KonteksPasien = {}) {
  const turunan = form.hitung(isian, k);
  return {
    turunan,
    narasi: form.ringkas(isian, k),
    kategori: saranKategori(semuaIsian(form), isian, turunan, k),
  };
}

// ── Validasi & pembersihan ────────────────────────────────────────────────────

function bulat(v: number, desimal = 0): number {
  const f = 10 ** desimal;
  return Math.round(v * f) / f;
}

function nilaiKolom(def: KolomTabel, v: unknown, galat: string[], label: string): number | string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  if (def.tipe === "angka") {
    if (typeof v !== "number" || !Number.isFinite(v) || v < def.min || v > def.max) {
      galat.push(`${label}: harus angka ${def.min}–${def.max}${def.satuan ? ` ${def.satuan}` : ""}`);
      return undefined;
    }
    return bulat(v, def.desimal);
  }
  if (typeof v !== "string") { galat.push(`${label}: format tidak valid`); return undefined; }
  if (def.tipe === "pilih") {
    if (!def.opsi.some((o) => o.v === v)) { galat.push(`${label}: pilihan tidak dikenal`); return undefined; }
    return v;
  }
  const t = v.trim();
  if (!t) return undefined;
  if (t.length > (def.maks ?? 1000)) { galat.push(`${label}: maksimal ${def.maks ?? 1000} karakter`); return undefined; }
  return t;
}

function nilaiIsian(def: DefIsian, v: unknown, galat: string[]): Nilai | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  if (def.tipe === "multi") {
    if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !def.opsi.some((o) => o.v === x))) {
      galat.push(`${def.label}: pilihan tidak dikenal`);
      return undefined;
    }
    const unik = [...new Set(v as string[])];
    if (def.eksklusif && unik.includes(def.eksklusif) && unik.length > 1) {
      galat.push(`${def.label}: "${def.opsi.find((o) => o.v === def.eksklusif)?.label}" tidak bisa digabung pilihan lain`);
      return undefined;
    }
    return unik.length ? unik : undefined;
  }
  if (def.tipe === "tabel") {
    if (!Array.isArray(v)) { galat.push(`${def.label}: format tidak valid`); return undefined; }
    if (v.length > def.maksBaris) { galat.push(`${def.label}: maksimal ${def.maksBaris} baris`); return undefined; }
    const rows: NilaiBaris[] = [];
    v.forEach((raw, i) => {
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) { galat.push(`${def.label} baris ${i + 1}: format tidak valid`); return; }
      const row: NilaiBaris = {};
      for (const kol of def.kolom) {
        const x = nilaiKolom(kol, (raw as Record<string, unknown>)[kol.key], galat, `${def.label} baris ${i + 1} — ${kol.label}`);
        if (x !== undefined) row[kol.key] = x;
      }
      if (Object.keys(row).length) rows.push(row);
    });
    return rows.length ? rows : undefined;
  }
  return nilaiKolom(def, v, galat, def.label);
}

/**
 * Validasi isian terhadap katalog: kunci tak dikenal & isian tersembunyi (tampil=false) dibuang,
 * angka dicek rentang & dibulatkan, pilihan dicek ke daftar opsi. `galat` kosong = sah.
 */
export function validasiIsian(form: FormPenunjang, raw: unknown): { isian: Isian; galat: string[] } {
  const galat: string[] = [];
  const isian: Isian = {};
  if (raw === undefined || raw === null) return { isian, galat };
  if (typeof raw !== "object" || Array.isArray(raw)) return { isian, galat: ["Isian tidak valid"] };
  const src = raw as Record<string, unknown>;
  const defs = semuaIsian(form);
  // Dua lintasan: nilai dulu, lalu buang yang tersembunyi (kondisi tampil membaca isian bersih).
  for (const def of defs) {
    const v = nilaiIsian(def, src[def.key], galat);
    if (v !== undefined) isian[def.key] = v;
  }
  for (const def of defs) if (def.tampil && !def.tampil(isian)) delete isian[def.key];
  return { isian, galat };
}

export function jumlahTerisi(form: FormPenunjang, isian: Isian, seksiId?: string): { terisi: number; total: number } {
  const defs = seksiId ? form.seksi.find((s) => s.id === seksiId)?.isian ?? [] : semuaIsian(form);
  const tampak = defs.filter((d) => !d.tampil || d.tampil(isian));
  return { terisi: tampak.filter((d) => isian[d.key] !== undefined).length, total: tampak.length };
}
