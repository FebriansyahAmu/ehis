// Audiometri nada murni — ambang hantaran udara (AC) 250–8000 Hz & tulang (BC) 500–4000 Hz per telinga
// (dB HL), audiogram simbol ASHA (O merah kanan, X biru kiri). Rata-rata nada murni (PTA) 0,5/1/2/4 kHz
// & derajat WHO World Report on Hearing (2021): < 20 normal · 20–< 35 ringan · 35–< 50 sedang ·
// 50–< 65 sedang-berat · 65–< 80 berat · 80–< 95 sangat berat · ≥ 95 total. Jenis dari air-bone gap > 10 dB.

import type { DefIsian, FormPenunjang, Isian, IsianAngka, Opsi, Turunan } from "./katalogTipe";
import { angka, fmt, kalimat, kalimatBerlabel, labelOpsi, paragraf, sebutPilih, teks } from "./bantu";

export const FREK_AC = [250, 500, 1000, 2000, 4000, 8000] as const;
export const FREK_BC = [500, 1000, 2000, 4000] as const;
export const FREK_PTA = [500, 1000, 2000, 4000] as const;
export type Telinga = "ka" | "ki";

export const kunciAmbang = (jalur: "ac" | "bc", t: Telinga, f: number) => `${jalur}_${t}_${f}`;

function isianAmbang(jalur: "ac" | "bc", t: Telinga, f: number): IsianAngka {
  return {
    key: kunciAmbang(jalur, t, f),
    label: `${jalur.toUpperCase()} ${t === "ka" ? "kanan" : "kiri"} ${f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`}`,
    tipe: "angka", satuan: "dB HL", min: -10, max: 120, lebar: 1, normal: { max: 20 },
  };
}

const AMBANG: DefIsian[] = (["ka", "ki"] as const).flatMap((t) => [
  ...FREK_AC.map((f) => isianAmbang("ac", t, f)),
  ...FREK_BC.map((f) => isianAmbang("bc", t, f)),
]);

const TIMPANO: Opsi[] = [
  { v: "A", label: "A", nada: "normal" }, { v: "As", label: "As", nada: "waspada" }, { v: "Ad", label: "Ad", nada: "waspada" },
  { v: "B", label: "B", nada: "abnormal" }, { v: "C", label: "C", nada: "waspada" }, { v: "tidak", label: "Tidak diperiksa" },
];
const KEANDALAN: Opsi[] = [
  { v: "baik", label: "Baik", nada: "normal" }, { v: "sedang", label: "Sedang", nada: "waspada" }, { v: "buruk", label: "Buruk", nada: "abnormal" },
];

/** Rata-rata ambang pada frekuensi tertentu — undefined bila ada yang kosong. */
export function rataAmbang(d: Isian, jalur: "ac" | "bc", t: Telinga, frek: readonly number[]): number | undefined {
  const v = frek.map((f) => angka(d, kunciAmbang(jalur, t, f)));
  if (v.some((x) => x === undefined)) return undefined;
  return (v as number[]).reduce((a, b) => a + b, 0) / v.length;
}

export function derajatWho(pta: number): { label: string; nada: Turunan["nada"] } {
  if (pta < 20) return { label: "Normal", nada: "normal" };
  if (pta < 35) return { label: "Ringan", nada: "waspada" };
  if (pta < 50) return { label: "Sedang", nada: "abnormal" };
  if (pta < 65) return { label: "Sedang-berat", nada: "abnormal" };
  if (pta < 80) return { label: "Berat", nada: "abnormal" };
  if (pta < 95) return { label: "Sangat berat", nada: "abnormal" };
  return { label: "Total", nada: "abnormal" };
}

/** Jenis gangguan dengar dari PTA AC, PTA BC & air-bone gap (> 10 dB bermakna). */
export function jenisGangguan(d: Isian, t: Telinga): string | undefined {
  const ac = rataAmbang(d, "ac", t, FREK_PTA);
  if (ac === undefined) return undefined;
  if (ac < 20) return "normal";
  const bc = rataAmbang(d, "bc", t, FREK_BC);
  if (bc === undefined) return "belum dapat ditentukan (BC belum lengkap)";
  const gap = ac - bc;
  if (gap > 10) return bc < 20 ? "tuli konduktif" : "tuli campuran";
  return "tuli sensorineural";
}

const nama = (t: Telinga) => (t === "ka" ? "kanan" : "kiri");

function hitung(d: Isian): Turunan[] {
  const out: Turunan[] = [];
  const pta: Partial<Record<Telinga, number>> = {};
  for (const t of ["ka", "ki"] as const) {
    const v = rataAmbang(d, "ac", t, FREK_PTA);
    if (v === undefined) continue;
    pta[t] = v;
    const w = derajatWho(v);
    const jenis = jenisGangguan(d, t);
    out.push({ label: `Telinga ${nama(t)}`, nilai: `PTA ${fmt(v, 1)} dB · ${w.label}`, nada: w.nada, ket: jenis && jenis !== "normal" ? jenis.charAt(0).toUpperCase() + jenis.slice(1) : undefined });
  }
  if (pta.ka !== undefined && pta.ki !== undefined) {
    const baik = Math.min(pta.ka, pta.ki);
    const w = derajatWho(baik);
    out.push({ label: "Derajat WHO (telinga lebih baik)", nilai: w.label, nada: w.nada });
    if (Math.abs(pta.ka - pta.ki) >= 15) {
      out.push({ label: "Asimetri", nilai: `Selisih PTA ${fmt(Math.abs(pta.ka - pta.ki), 1)} dB`, nada: "waspada", ket: "Gangguan asimetris — pertimbangkan evaluasi retrokoklea." });
    }
  }
  return out;
}

function ringkasTelinga(d: Isian, t: Telinga): string {
  const ac = rataAmbang(d, "ac", t, FREK_PTA);
  if (ac === undefined) return "";
  const jenis = jenisGangguan(d, t);
  return `telinga ${nama(t)} PTA ${fmt(ac, 1)} dB HL (${derajatWho(ac).label.toLowerCase()}${jenis && jenis !== "normal" ? `, ${jenis}` : ""})`;
}

function ringkas(d: Isian): string {
  return paragraf(
    kalimat(ringkasTelinga(d, "ka"), ringkasTelinga(d, "ki")),
    kalimatBerlabel(
      "Timpanometri",
      teks(d, "timpano_ka") && teks(d, "timpano_ka") !== "tidak" && `kanan tipe ${labelOpsi(TIMPANO, teks(d, "timpano_ka"))}`,
      teks(d, "timpano_ki") && teks(d, "timpano_ki") !== "tidak" && `kiri tipe ${labelOpsi(TIMPANO, teks(d, "timpano_ki"))}`,
    ),
    kalimat(sebutPilih(d, "masking", MASKING, "masking "), sebutPilih(d, "keandalan", KEANDALAN, "keandalan respons ")),
    teks(d, "catatan"),
  );
}

const MASKING: Opsi[] = [{ v: "ya", label: "Dilakukan" }, { v: "tidak", label: "Tidak dilakukan" }];

export const FORM_AUDIOMETRI: FormPenunjang = {
  jenis: "Audiometri",
  judul: "Audiometri nada murni",
  singkat: "Audiometri",
  deskripsi: "Ambang dengar AC/BC per telinga pada audiogram, PTA & derajat WHO 2021, timpanometri.",
  acuan: ["WHO World Report on Hearing (2021) — derajat gangguan dengar", "ASHA — simbol audiogram & audiometri nada murni"],
  seksi: [
    {
      id: "audiogram",
      judul: "Audiogram",
      ket: "Ketik ambang (dB HL) per frekuensi; grafik diperbarui langsung. Kosongkan bila tidak diperiksa.",
      widget: "audiogram",
      isian: AMBANG,
    },
    {
      id: "lain",
      judul: "Timpanometri & keandalan",
      isian: [
        { key: "timpano_ka", label: "Timpanogram kanan", tipe: "pilih", lebar: 3, opsi: TIMPANO, bantuan: "Klasifikasi Jerger: A normal · As kaku · Ad lentur · B datar (cairan/perforasi) · C tekanan negatif." },
        { key: "timpano_ki", label: "Timpanogram kiri", tipe: "pilih", lebar: 3, opsi: TIMPANO },
        { key: "masking", label: "Masking", tipe: "pilih", lebar: 3, opsi: MASKING },
        { key: "keandalan", label: "Keandalan respons", tipe: "pilih", lebar: 3, opsi: KEANDALAN },
        { key: "catatan", label: "Catatan tambahan", tipe: "teks", lebar: 6, baris: 2, maks: 1000 },
      ],
    },
  ],
  hitung: (d) => hitung(d),
  ringkas: (d) => ringkas(d),
};
