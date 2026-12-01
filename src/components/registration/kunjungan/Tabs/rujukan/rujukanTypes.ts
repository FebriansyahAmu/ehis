// Tipe & konstanta bersama rujukan registrasi (tab Surat Rujukan · langkah Rujukan modal Daftar
// Kunjungan). Data rujukan masuk = V-Claim (lib/bpjs/vClaimRujukan) — mock lokal lama
// (MOCK_RUJUKAN, kode/nama RS tertanam) DIHAPUS. Yang tersisa: katalog ICD-10 cadangan (bila
// master ICD tak terjangkau), daftar SMF cadangan (bila master poli kosong), contoh SEP ranap untuk
// pasien demo, dan format tanggal.

export interface IcdOption { code: string; name: string }

// ─── SMF / poli cadangan (master Location Rawat_Jalan kosong / gagal) ─────────

export const SMF_LIST: string[] = [
  "Penyakit Dalam",
  "Jantung & Pembuluh Darah",
  "Syaraf (Neurologi)",
  "Bedah Umum",
  "Bedah Ortopedi & Traumatologi",
  "Paru",
  "Urologi",
  "Mata",
  "THT-KL",
  "Kulit & Kelamin",
  "Obstetri & Ginekologi",
  "Anak (Pediatri)",
  "Ginjal (Nefrologi)",
  "Endokrinologi & Metabolik",
  "Onkologi Medik",
  "Rehabilitasi Medik",
  "Psikiatri",
];

// ─── ICD-10 mini-katalog cadangan ─────────────────────────────

export const ICD10_MAP: Record<string, string> = {
  N18: "Chronic kidney disease",
  I10: "Hypertension (essential)",
  E11: "Type 2 diabetes mellitus",
  J18: "Pneumonia, unspecified",
  I21: "Acute myocardial infarction",
  K29: "Gastritis and duodenitis",
  A09: "Gastroenteritis and colitis",
  J06: "Acute upper respiratory tract infection",
  N39: "Urinary tract infection",
  M54: "Dorsalgia (back pain)",
  I50: "Heart failure",
  J44: "Chronic obstructive pulmonary disease",
  K92: "Gastrointestinal haemorrhage",
  B20: "HIV disease",
  E14: "Unspecified diabetes mellitus",
  I25: "Chronic ischaemic heart disease",
  J45: "Asthma",
  K35: "Acute appendicitis",
  N40: "Benign prostatic hyperplasia",
  Z51: "Encounter for other medical care",
  I63: "Cerebral infarction (stroke)",
  G40: "Epilepsy",
  K80: "Cholelithiasis (gallstones)",
  L20: "Atopic dermatitis",
  M06: "Rheumatoid arthritis",
};

export const ICD10_CATALOG: IcdOption[] = Object.entries(ICD10_MAP).map(([code, name]) => ({ code, name }));

export function getIcdName(code: string): string {
  return ICD10_MAP[code] ?? code;
}

/** Tanggal pendek Indonesia (mis. "12 Mar 2026") dari ISO tanggal / instan. */
export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

// ─── Contoh SEP rawat inap — HANYA untuk pasien demo (non-UUID) ───────────────

export const MOCK_SEP_RANAP = {
  noSEP:     "0301R0010125P000001",
  diagnosa:  "I50",
  tglKeluar: "10 Maret 2026",
  kelas:     "Kelas II",
  dokter:    "dr. Budi Santoso, Sp.JP",
};
