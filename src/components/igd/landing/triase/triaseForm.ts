// Modul murni form Triase landing IGD — bentuk isian, pilihan (kosakata SAMA dengan TriaseTab &
// cetakan; nilai tersimpan di medicalrecord.triase), saran level dari primary survey, validasi isian
// wajib (selaras Zod TriaseInput di server), kriteria tabel triase (protokol master, sama dengan
// TriaseTab rekam medis) dan konversi ke payload POST /kunjungan/:id/triase · POST /triase.

import type { TriaseDTO, TriaseInput } from "@/lib/schemas/triase";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import type { TriaseKode } from "../igdLanding";

export interface FormTriase {
  caraMasuk: string;
  kondisiTiba: string;
  keluhanUtama: string;
  onset: string;
  lokasiKeluhan: string;
  kualitasKeluhan: string;
  skalaBerat: string;
  faktorPemberat: string;
  faktorPeringan: string;
  gejalaPenyerta: string[];
  riwayatSerupa: string;
  airwayStatus: string;
  suaraNapasAbnormal: string[];
  breathingQuality: string;
  pergerakanDada: string;
  ototBantu: string;
  sianosis: string;
  nadiTeraba: string;
  kualitasNadi: string;
  crt: string;
  kondisiKulit: string;
  perdarahan: string;
  avpu: string;
  pupil: string;
  refleksCahaya: string;
  traumaLuka: string;
  lokasiLuka: string;
  suhuKulit: string;
  diagnosisSementara: string;
  tindakanTriase: string[];
  triageLevel: TriaseKode | "";
  perawatTriase: string;
  waktuTriase: string;
  /** Protokol master Triase IGD yang dipakai (snapshot kode/nama ikut tersimpan). */
  protocolId: string;
  protocolKode: string;
  protocolNama: string;
  /** Kriteria tabel triase yang dicentang (snapshot sel matrix). */
  selectedCriteria: KriteriaTerpilih[];
}

/** Satu sel kriteria yang dicentang. Identitas natural = (parameterKode, levelKode, nilai). */
export interface KriteriaTerpilih {
  parameterKode: string;
  parameterLabel: string;
  levelKode: string;
  levelLabel: string;
  nilai: string;
}

export const kunciKriteria = (c: { parameterKode: string; levelKode: string; nilai: string }) =>
  `${c.parameterKode}|${c.levelKode}|${c.nilai}`;

export type Kunci = keyof FormTriase;
export type SetForm = <K extends Kunci>(k: K, v: FormTriase[K]) => void;

const sekarang = () => toLocalInputValue(new Date().toISOString());

export function formKosong(keluhan = "", perawat = ""): FormTriase {
  return {
    caraMasuk: "", kondisiTiba: "",
    keluhanUtama: keluhan, onset: "", lokasiKeluhan: "", kualitasKeluhan: "", skalaBerat: "",
    faktorPemberat: "", faktorPeringan: "", gejalaPenyerta: [], riwayatSerupa: "",
    airwayStatus: "", suaraNapasAbnormal: [],
    breathingQuality: "", pergerakanDada: "", ototBantu: "", sianosis: "",
    nadiTeraba: "", kualitasNadi: "", crt: "", kondisiKulit: "", perdarahan: "",
    avpu: "", pupil: "", refleksCahaya: "",
    traumaLuka: "", lokasiLuka: "", suhuKulit: "",
    diagnosisSementara: "", tindakanTriase: [],
    triageLevel: "", perawatTriase: perawat, waktuTriase: sekarang(),
    protocolId: "", protocolKode: "", protocolNama: "", selectedCriteria: [],
  };
}

/** Triase ulang = pengkajian BARU berisi pengkajian terakhir; waktu & perawat diganti yang sekarang. */
export function formDariDto(d: TriaseDTO, perawat: string): FormTriase {
  const s = (v: string | null) => v ?? "";
  return {
    caraMasuk: d.caraMasuk, kondisiTiba: d.kondisiTiba,
    keluhanUtama: d.keluhanUtama, onset: d.onset, lokasiKeluhan: s(d.lokasiKeluhan),
    kualitasKeluhan: s(d.kualitasKeluhan), skalaBerat: s(d.skalaBerat),
    faktorPemberat: s(d.faktorPemberat), faktorPeringan: s(d.faktorPeringan),
    gejalaPenyerta: d.gejalaPenyerta, riwayatSerupa: s(d.riwayatSerupa),
    airwayStatus: d.airwayStatus, suaraNapasAbnormal: d.suaraNapasAbnormal,
    breathingQuality: d.breathingQuality, pergerakanDada: s(d.pergerakanDada), ototBantu: s(d.ototBantu), sianosis: s(d.sianosis),
    nadiTeraba: d.nadiTeraba, kualitasNadi: s(d.kualitasNadi), crt: s(d.crt), kondisiKulit: s(d.kondisiKulit), perdarahan: s(d.perdarahan),
    avpu: d.avpu, pupil: s(d.pupil), refleksCahaya: s(d.refleksCahaya),
    traumaLuka: s(d.traumaLuka), lokasiLuka: s(d.lokasiLuka), suhuKulit: s(d.suhuKulit),
    diagnosisSementara: s(d.diagnosisSementara), tindakanTriase: d.tindakanTriase,
    triageLevel: d.triageLevel, perawatTriase: perawat || d.perawatTriase, waktuTriase: sekarang(),
    protocolId: s(d.protocolId), protocolKode: s(d.protocolKode), protocolNama: s(d.protocolNama),
    selectedCriteria: d.selectedCriteria.map((c) => ({
      parameterKode: c.parameterKode, parameterLabel: c.parameterLabel,
      levelKode: c.levelKode, levelLabel: c.levelLabel, nilai: c.nilai,
    })),
  };
}

export function keInput(f: FormTriase): TriaseInput {
  if (!f.triageLevel) throw new Error("Level triase belum dipilih");
  return {
    ...f,
    triageLevel: f.triageLevel,
    lokasiLuka: f.traumaLuka === "Ada" ? f.lokasiLuka : "",
    // Jam form = jam lokal browser → kirim instan ISO (server membaca jam naif sebagai jam RS).
    waktuTriase: localInputToIso(f.waktuTriase) ?? "",
    // Kriteria hanya bermakna bersama protokolnya (matrix berbeda per protokol).
    selectedCriteria: f.protocolId ? f.selectedCriteria : [],
  };
}

// ── Pilihan (kosakata kanonik) ────────────────────────────────────────────────

export const OPSI = {
  caraMasuk: ["Jalan Kaki", "Kursi Roda", "Brankar", "Ambulans RS", "Ambulans 118"],
  kondisiTiba: ["Sadar", "Penurunan Kesadaran", "Tidak Sadar", "Gelisah / Agitasi"],
  skalaBerat: ["Ringan", "Sedang", "Berat", "Sangat Berat"],
  kualitasKeluhan: ["Tumpul", "Tajam / Menusuk", "Seperti Ditekan", "Seperti Terbakar", "Berdenyut", "Kolik"],
  gejalaPenyerta: ["Mual", "Muntah", "Demam", "Sesak Napas", "Nyeri Kepala", "Pusing", "Keringat Dingin", "Lemas", "Pingsan", "Diare", "Batuk", "Kejang"],
  airwayStatus: ["Bebas / Paten", "Tersumbat Parsial", "Tersumbat Total"],
  suaraNapasAbnormal: ["Stridor", "Gurgling", "Snoring", "Tidak Ada"],
  breathingQuality: ["Normal", "Sesak / Distress", "Tidak Bernapas"],
  pergerakanDada: ["Simetris", "Asimetris"],
  yaTidak: ["Tidak", "Ya"],
  nadiTeraba: ["Teraba", "Tidak Teraba"],
  kualitasNadi: ["Kuat & Teratur", "Lemah", "Tidak Teraba"],
  crt: ["< 2 detik", "≥ 2 detik"],
  kondisiKulit: ["Hangat & Kering", "Pucat", "Dingin", "Lembab"],
  perdarahan: ["Tidak Ada", "Ada — Terkontrol", "Ada — Tidak Terkontrol"],
  avpu: ["Alert", "Verbal", "Pain", "Unresponsive"],
  pupil: ["Isokor", "Anisokor", "Miosis", "Midriasis"],
  refleksCahaya: ["+/+", "+/−", "−/−"],
  traumaLuka: ["Tidak Ada", "Ada"],
  suhuKulit: ["Normal", "Hipertermi", "Hipotermi"],
  tindakanTriase: ["Pemberian O₂", "IV Line", "Monitor EKG", "NGT", "Kateter", "RJP", "Cairan IV", "Lainnya"],
} as const;

/** Nilai yang menandakan ancaman jiwa pada primary survey → sorot rose. */
export const NILAI_KRITIS = new Set<string>(["Tersumbat Total", "Tidak Bernapas", "Tidak Teraba", "Unresponsive", "Ada — Tidak Terkontrol"]);

export function kondisiKritis(f: FormTriase): boolean {
  return f.airwayStatus === "Tersumbat Total" || f.breathingQuality === "Tidak Bernapas"
    || f.nadiTeraba === "Tidak Teraba" || f.avpu === "Unresponsive";
}

/** Saran level dari primary survey — bantuan keputusan; perawat tetap menentukan. */
export function saranLevel(f: FormTriase): TriaseKode | null {
  if (!f.airwayStatus && !f.breathingQuality && !f.nadiTeraba && !f.avpu) return null;
  if (kondisiKritis(f)) return "P1";
  if (
    f.airwayStatus === "Tersumbat Parsial" || f.breathingQuality === "Sesak / Distress" || f.avpu === "Pain"
    || f.perdarahan === "Ada — Tidak Terkontrol" || f.crt === "≥ 2 detik"
  ) return "P2";
  if (f.avpu === "Verbal") return "P3";
  if (f.avpu === "Alert" && f.breathingQuality === "Normal" && f.nadiTeraba === "Teraba") return "P3";
  return null;
}

/** Alasan saran (untuk ditampilkan di samping saran level). */
export function alasanSaran(f: FormTriase): string[] {
  const a: string[] = [];
  if (f.airwayStatus && f.airwayStatus !== "Bebas / Paten") a.push(`Airway ${f.airwayStatus.toLowerCase()}`);
  if (f.breathingQuality && f.breathingQuality !== "Normal") a.push(f.breathingQuality);
  if (f.nadiTeraba === "Tidak Teraba") a.push("Nadi tidak teraba");
  if (f.crt === "≥ 2 detik") a.push("CRT ≥ 2 detik");
  if (f.perdarahan === "Ada — Tidak Terkontrol") a.push("Perdarahan tidak terkontrol");
  if (f.avpu && f.avpu !== "Alert") a.push(`AVPU ${f.avpu}`);
  return a;
}

// ── Bagian & isian wajib ──────────────────────────────────────────────────────

export type Bagian = "kedatangan" | "keluhan" | "survey" | "kriteria" | "keputusan";

export const BAGIAN: { id: Bagian; label: string }[] = [
  { id: "kedatangan", label: "Kedatangan" },
  { id: "keluhan", label: "Keluhan" },
  { id: "survey", label: "Primary survey" },
  { id: "kriteria", label: "Kriteria" },
  { id: "keputusan", label: "Keputusan" },
];

export const WAJIB: { k: Kunci; label: string; bagian: Bagian }[] = [
  { k: "caraMasuk", label: "Cara masuk", bagian: "kedatangan" },
  { k: "kondisiTiba", label: "Kondisi saat tiba", bagian: "kedatangan" },
  { k: "keluhanUtama", label: "Keluhan utama", bagian: "keluhan" },
  { k: "onset", label: "Onset", bagian: "keluhan" },
  { k: "airwayStatus", label: "Status airway", bagian: "survey" },
  { k: "breathingQuality", label: "Kualitas napas", bagian: "survey" },
  { k: "nadiTeraba", label: "Nadi", bagian: "survey" },
  { k: "avpu", label: "Tingkat kesadaran (AVPU)", bagian: "survey" },
  { k: "triageLevel", label: "Level triase", bagian: "keputusan" },
  { k: "perawatTriase", label: "Perawat triase", bagian: "keputusan" },
];

export const isiKosong = (f: FormTriase, k: Kunci) => {
  const v = f[k];
  return Array.isArray(v) ? v.length === 0 : !String(v).trim();
};

export function bagianLengkap(f: FormTriase, b: Bagian): boolean {
  if (b === "kriteria") return f.selectedCriteria.length > 0; // opsional: "lengkap" bila ada yang dicentang
  return WAJIB.filter((w) => w.bagian === b).every((w) => !isiKosong(f, w.k));
}

export function cekGalat(f: FormTriase): Partial<Record<Kunci, string>> {
  const g: Partial<Record<Kunci, string>> = {};
  for (const w of WAJIB) if (isiKosong(f, w.k)) g[w.k] = `${w.label} wajib diisi`;
  if (f.waktuTriase && Number.isNaN(new Date(f.waktuTriase).getTime())) g.waktuTriase = "Waktu triase tidak valid";
  else if (f.waktuTriase && new Date(f.waktuTriase).getTime() > Date.now() + 5 * 60_000) g.waktuTriase = "Waktu triase tidak boleh di masa depan";
  return g;
}

/** id elemen fokus untuk isian (dipakai saat menggeser fokus ke galat pertama). */
export const idIsian = (k: Kunci) => `triase-${k}`;
