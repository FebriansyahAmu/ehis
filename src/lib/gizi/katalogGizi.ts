// Katalog Gizi & Nutrisi Rawat Inap — dipakai BERSAMA oleh UI dan server (murni, tanpa I/O).
//
// Acuan:
//  - Proses Asuhan Gizi Terstandar (PAGT, Kemenkes 2014; adaptasi Nutrition Care Process) dan
//    Pedoman Pelayanan Gizi RS (PMK 78/2013): skrining → asesmen → diagnosis → intervensi → monev.
//  - SATUSEHAT Rawat Inap langkah 20 "Pengiriman Data Diet (NutritionOrder)" + use case Gizi:
//    jenis diet = oralDiet.type (Lampiran 10), bentuk makanan = oralDiet.texture.modifier
//    (Lampiran 11), zat gizi = oralDiet.nutrient (SNOMED CT). Kode di sini disalin dari lampiran
//    terminologi SATUSEHAT agar instruksi diet bisa dipetakan 1:1 ke NutritionOrder.
//  - GLIM (Global Leadership Initiative on Malnutrition) untuk diagnosis malnutrisi.
//  - Estimasi sisa makanan cara Comstock (skala porsi dihabiskan).

export const SISTEM_KEMKES = "http://terminology.kemkes.go.id/CodeSystem/clinical-term";
export const SISTEM_SNOMED = "http://snomed.info/sct";

export interface Kode { sistem: string; kode: string; display: string }

// ── Jenis diet (NutritionOrder.oralDiet.type — Lampiran 10) ───────────────────
export interface DefDiet { key: string; label: string; kelompok: string; kode: Kode }
const K = (kode: string, display: string): Kode => ({ sistem: SISTEM_KEMKES, kode, display });
const S = (kode: string, display: string): Kode => ({ sistem: SISTEM_SNOMED, kode, display });

export const JENIS_DIET: readonly DefDiet[] = [
  { key: "dm", label: "Diet Diabetes Melitus (DM)", kelompok: "Metabolik", kode: K("OV000370", "Diet Diabetes Melitus (DM)") },
  { key: "dm_rg", label: "Diet DM Rendah Garam", kelompok: "Metabolik", kode: K("OV000371", "Diet Diabetes Melitus (DM) Rendah Garam (RG)") },
  { key: "rendah_purin", label: "Diet Rendah Purin", kelompok: "Metabolik", kode: S("22745007", "Low purine diet") },
  { key: "rendah_yodium", label: "Diet Rendah Yodium", kelompok: "Metabolik", kode: S("437321000124104", "Decreased iodine diet") },
  { key: "jantung", label: "Diet Jantung", kelompok: "Jantung & tekanan darah", kode: K("OV000380", "Diet Jantung") },
  { key: "rendah_garam", label: "Diet Rendah Garam", kelompok: "Jantung & tekanan darah", kode: S("386619000", "Low salt diet") },
  { key: "rendah_lemak", label: "Diet Rendah Lemak", kelompok: "Jantung & tekanan darah", kode: S("1055207008", "Decreased fat and oil diet") },
  { key: "rp_20_40", label: "Rendah Protein 20–40 g", kelompok: "Ginjal", kode: K("OV000374", "Diet Rendah Protein (RP/protein 20 - 40 g)") },
  { key: "rp_50", label: "Rendah Protein 50 g", kelompok: "Ginjal", kode: K("OV000375", "Diet Rendah Protein (RP/protein 50 g)") },
  { key: "rp_60", label: "Rendah Protein 60 g", kelompok: "Ginjal", kode: K("OV000376", "Diet Rendah Protein (RP/protein 60 g)") },
  { key: "dmrp_20_40", label: "DM Rendah Protein 20–40 g", kelompok: "Ginjal", kode: K("OV000377", "Diet Diabetes Melitus Rendah Protein (DMRP/protein 20 - 40 g)") },
  { key: "dmrp_50", label: "DM Rendah Protein 50 g", kelompok: "Ginjal", kode: K("OV000378", "Diet Diabetes Melitus Rendah Protein (DMRP/protein 50 g)") },
  { key: "dmrp_60", label: "DM Rendah Protein 60 g", kelompok: "Ginjal", kode: K("OV000379", "Diet Diabetes Melitus Rendah Protein (DMRP/protein 60 g)") },
  { key: "hd", label: "Diet Hemodialisis", kelompok: "Ginjal", kode: S("278904002", "Hemodialysis diet") },
  { key: "hd_dm", label: "Diet Hemodialisis DM", kelompok: "Ginjal", kode: K("OV000382", "Diet Hemodialisis Diabetes Melitus") },
  { key: "hd_rg", label: "Diet Hemodialisis Rendah Garam", kelompok: "Ginjal", kode: K("OV000383", "Diet Hemodialisis Rendah Garam") },
  { key: "hati", label: "Diet Hati", kelompok: "Saluran cerna", kode: K("OV000372", "Diet Hati (DH)") },
  { key: "lambung", label: "Diet Lambung", kelompok: "Saluran cerna", kode: K("OV000373", "Diet lambung (DL)") },
  { key: "rendah_sisa", label: "Diet Rendah Sisa", kelompok: "Saluran cerna", kode: S("160675002", "Low residue diet") },
  { key: "tktp", label: "Tinggi Protein (TKTP)", kelompok: "Kebutuhan khusus", kode: S("1055200005", "Increased protein and/or protein derivative diet") },
  { key: "hiperemesis", label: "Diet Hiperemesis", kelompok: "Kebidanan", kode: K("OV000385", "Diet Hiperemesis") },
  { key: "preeklamsia", label: "Diet Preeklamsia", kelompok: "Kebidanan", kode: K("OV000386", "Diet Preeklamsia") },
  { key: "tes", label: "Diet Tes Pemeriksaan", kelompok: "Lainnya", kode: K("OV000387", "Diet Tes pemeriksaan") },
  { key: "vegetarian", label: "Diet Vegetarian", kelompok: "Lainnya", kode: S("765021002", "Vegetarian diet") },
];
export const DIET_BY_KEY: Record<string, DefDiet> = Object.fromEntries(JENIS_DIET.map((d) => [d.key, d]));
export const KELOMPOK_DIET = [...new Set(JENIS_DIET.map((d) => d.kelompok))];

// ── Bentuk makanan (NutritionOrder.oralDiet.texture.modifier — Lampiran 11) ───
export const BENTUK_MAKANAN = [
  { key: "biasa", label: "Biasa", ket: "Makanan padat", kode: S("228060008", "Solid food") },
  { key: "lunak", label: "Lunak", ket: "Nasi tim / bubur", kode: S("228059003", "Soft food") },
  { key: "saring", label: "Saring", ket: "Disaring halus", kode: S("441791000124106", "Strained food") },
  { key: "blender", label: "Blender", ket: "Dihaluskan blender", kode: K("OV000368", "Makanan blenderized") },
  { key: "cair", label: "Cair", ket: "Makanan cair", kode: S("228055009", "Liquidized food") },
] as const;
export type BentukKey = (typeof BENTUK_MAKANAN)[number]["key"];
export const BENTUK_KEYS = BENTUK_MAKANAN.map((b) => b.key) as unknown as readonly [BentukKey, ...BentukKey[]];
export const BENTUK_BY_KEY = Object.fromEntries(BENTUK_MAKANAN.map((b) => [b.key, b])) as Record<BentukKey, (typeof BENTUK_MAKANAN)[number]>;

// ── Rute pemberian ────────────────────────────────────────────────────────────
export const RUTE_OPSI = ["oral", "enteral", "oral_enteral"] as const;
export type Rute = (typeof RUTE_OPSI)[number];
export const RUTE_LABEL: Record<Rute, string> = { oral: "Oral", enteral: "Enteral (sonde)", oral_enteral: "Oral + enteral" };

export const JALUR_ENTERAL = ["ngt", "ogt", "ngt_duo", "peg"] as const;
export type JalurEnteral = (typeof JALUR_ENTERAL)[number];
export const JALUR_ENTERAL_LABEL: Record<JalurEnteral, string> = {
  ngt: "NGT", ogt: "OGT", ngt_duo: "Nasoduodenal/jejunal", peg: "Gastrostomi (PEG)",
};

// ── Target zat gizi (oralDiet.nutrient — SNOMED CT) ───────────────────────────
export const ZAT_GIZI = [
  { key: "energi", label: "Energi", satuan: "kkal", maks: 6000, kode: S("258790008", "calorie") },
  { key: "protein", label: "Protein", satuan: "g", maks: 400, kode: S("88878007", "Protein") },
  { key: "lemak", label: "Lemak", satuan: "g", maks: 400, kode: S("256674009", "Fat") },
  { key: "karbohidrat", label: "Karbohidrat", satuan: "g", maks: 1000, kode: S("2331003", "Carbohydrate") },
  { key: "natrium", label: "Natrium", satuan: "mg", maks: 10000, kode: S("39972003", "Sodium") },
  { key: "serat", label: "Serat", satuan: "g", maks: 100, kode: S("37202001", "Plant fiber") },
] as const;
export type ZatKey = (typeof ZAT_GIZI)[number]["key"];

// ── Waktu makan & porsi dihabiskan (Comstock) ─────────────────────────────────
export const WAKTU_MAKAN = [
  { key: "pagi", label: "Pagi", utama: true },
  { key: "selingan_pagi", label: "Selingan pagi", utama: false },
  { key: "siang", label: "Siang", utama: true },
  { key: "selingan_sore", label: "Selingan sore", utama: false },
  { key: "malam", label: "Malam", utama: true },
] as const;
export type WaktuMakan = (typeof WAKTU_MAKAN)[number]["key"];
export const WAKTU_KEYS = WAKTU_MAKAN.map((w) => w.key) as unknown as readonly [WaktuMakan, ...WaktuMakan[]];
export const WAKTU_LABEL = Object.fromEntries(WAKTU_MAKAN.map((w) => [w.key, w.label])) as Record<WaktuMakan, string>;

/** Skala Comstock (6 titik) dinyatakan sebagai porsi DIHABISKAN. */
export const PORSI = [
  { nilai: 100, label: "Habis", ket: "Sisa 0" },
  { nilai: 75, label: "¾ porsi", ket: "Sisa ¼" },
  { nilai: 50, label: "½ porsi", ket: "Sisa ½" },
  { nilai: 25, label: "¼ porsi", ket: "Sisa ¾" },
  { nilai: 5, label: "Dicicipi", ket: "Sisa ±95%" },
  { nilai: 0, label: "Tidak dimakan", ket: "Utuh" },
] as const;
export const NILAI_PORSI = PORSI.map((p) => p.nilai) as readonly number[];
export const PORSI_LABEL: Record<number, string> = Object.fromEntries(PORSI.map((p) => [p.nilai, p.label]));

export const ALASAN_TIDAK_HABIS = [
  { key: "nafsu", label: "Nafsu makan turun" },
  { key: "mual", label: "Mual / muntah" },
  { key: "menelan", label: "Sulit mengunyah / menelan" },
  { key: "sesak", label: "Sesak / lelah" },
  { key: "nyeri", label: "Nyeri" },
  { key: "rasa", label: "Tidak suka rasa / menu" },
  { key: "puasa", label: "Puasa tindakan / pemeriksaan" },
  { key: "luar", label: "Makan dari luar RS" },
  { key: "tidur", label: "Tidur / tidak di tempat" },
] as const;
export type AlasanKey = (typeof ALASAN_TIDAK_HABIS)[number]["key"];
export const ALASAN_KEYS = ALASAN_TIDAK_HABIS.map((a) => a.key) as unknown as readonly [AlasanKey, ...AlasanKey[]];
export const ALASAN_LABEL = Object.fromEntries(ALASAN_TIDAK_HABIS.map((a) => [a.key, a.label])) as Record<AlasanKey, string>;

// ── Diagnosis gizi (terminologi IDNT/eNCPT, domain NI · NC · NB) ─────────────
export const DIAGNOSIS_GIZI = [
  { kode: "NI-1.2", label: "Asupan energi tidak adekuat", domain: "NI" },
  { kode: "NI-2.1", label: "Asupan oral tidak adekuat", domain: "NI" },
  { kode: "NI-2.3", label: "Asupan enteral tidak adekuat", domain: "NI" },
  { kode: "NI-3.1", label: "Asupan cairan tidak adekuat", domain: "NI" },
  { kode: "NI-3.2", label: "Asupan cairan berlebih", domain: "NI" },
  { kode: "NI-5.1", label: "Peningkatan kebutuhan zat gizi", domain: "NI" },
  { kode: "NI-5.4", label: "Penurunan kebutuhan zat gizi", domain: "NI" },
  { kode: "NI-5.7.1", label: "Asupan protein tidak adekuat", domain: "NI" },
  { kode: "NI-5.10.2", label: "Asupan mineral (natrium) berlebih", domain: "NI" },
  { kode: "NC-1.1", label: "Kesulitan menelan", domain: "NC" },
  { kode: "NC-1.2", label: "Kesulitan mengunyah", domain: "NC" },
  { kode: "NC-1.4", label: "Gangguan fungsi gastrointestinal", domain: "NC" },
  { kode: "NC-2.2", label: "Perubahan nilai laboratorium terkait gizi", domain: "NC" },
  { kode: "NC-2.3", label: "Interaksi makanan dan obat", domain: "NC" },
  { kode: "NC-3.1", label: "Berat badan kurang", domain: "NC" },
  { kode: "NC-3.2", label: "Penurunan berat badan tak disengaja", domain: "NC" },
  { kode: "NC-3.3", label: "Kelebihan berat badan / obesitas", domain: "NC" },
  { kode: "NC-4.1", label: "Malnutrisi", domain: "NC" },
  { kode: "NB-1.1", label: "Kurang pengetahuan terkait makanan dan gizi", domain: "NB" },
  { kode: "NB-1.7", label: "Pemilihan makanan yang salah", domain: "NB" },
  { kode: "NB-2.6", label: "Kesulitan makan sendiri", domain: "NB" },
] as const;
export const DIAGNOSIS_BY_KODE: Record<string, (typeof DIAGNOSIS_GIZI)[number]> =
  Object.fromEntries(DIAGNOSIS_GIZI.map((d) => [d.kode, d]));
export const DOMAIN_DIAGNOSIS_LABEL: Record<string, string> = { NI: "Asupan", NC: "Klinis", NB: "Perilaku & lingkungan" };

// ── GLIM (diagnosis malnutrisi) ──────────────────────────────────────────────
export const GLIM_FENOTIP = [
  { key: "bb_turun", label: "Penurunan berat badan tak disengaja", ket: "> 5% dalam 6 bulan, atau > 10% lebih dari 6 bulan" },
  { key: "imt_rendah", label: "IMT rendah", ket: "Asia: < 18,5 (umur < 70 th) atau < 20 (≥ 70 th)" },
  { key: "otot_turun", label: "Massa otot berkurang", ket: "Dinilai dari pemeriksaan fisik, LLA/lingkar betis, atau alat ukur komposisi tubuh" },
] as const;
export const GLIM_ETIOLOGI = [
  { key: "asupan_turun", label: "Asupan atau asimilasi berkurang", ket: "≤ 50% kebutuhan > 1 minggu, berkurang apa pun > 2 minggu, atau gangguan absorpsi kronis" },
  { key: "inflamasi", label: "Inflamasi / beban penyakit", ket: "Penyakit akut/cedera atau penyakit kronis terkait inflamasi" },
] as const;
export type GlimFenotip = (typeof GLIM_FENOTIP)[number]["key"];
export type GlimEtiologi = (typeof GLIM_ETIOLOGI)[number]["key"];
export const GLIM_FENOTIP_KEYS = GLIM_FENOTIP.map((g) => g.key) as unknown as readonly [GlimFenotip, ...GlimFenotip[]];
export const GLIM_ETIOLOGI_KEYS = GLIM_ETIOLOGI.map((g) => g.key) as unknown as readonly [GlimEtiologi, ...GlimEtiologi[]];
export type Keparahan = "sedang" | "berat";

export interface HasilGlim { malnutrisi: boolean; kurang: string | null }
/** Malnutrisi bila ≥ 1 kriteria fenotip DAN ≥ 1 kriteria etiologi. */
export function nilaiGlim(fenotip: readonly string[], etiologi: readonly string[]): HasilGlim {
  if (fenotip.length && etiologi.length) return { malnutrisi: true, kurang: null };
  if (!fenotip.length && !etiologi.length) return { malnutrisi: false, kurang: null };
  return { malnutrisi: false, kurang: fenotip.length ? "Belum ada kriteria etiologi" : "Belum ada kriteria fenotip" };
}

// ── Peran ────────────────────────────────────────────────────────────────────
/** Role tenaga gizi (belum di-seed; lihat TECH_DEBT). Instruksi diet & asuhan gizi: Dokter atau tenaga gizi. */
export const ROLE_GIZI = ["Ahli Gizi", "Dietisien", "Nutrisionis"] as const;
export function bolehMenulisGizi(roles: readonly string[], isSuperuser: boolean): boolean {
  return isSuperuser || roles.includes("Dokter") || roles.some((r) => (ROLE_GIZI as readonly string[]).includes(r));
}

// ── Helper hitung ────────────────────────────────────────────────────────────
export function hitungImt(bbKg: number | null | undefined, tbCm: number | null | undefined): number | null {
  if (!bbKg || !tbCm || bbKg <= 0 || tbCm <= 0) return null;
  const m = tbCm / 100;
  return Math.round((bbKg / (m * m)) * 10) / 10;
}

/** Kisaran kebutuhan bila belum dihitung rinci: energi 25–30 kkal/kg BB, protein 1,0–1,5 g/kg BB. */
export function saranKebutuhan(bbKg: number | null | undefined): { energi: [number, number]; protein: [number, number] } | null {
  if (!bbKg || bbKg <= 0) return null;
  const r = (n: number, kel: number) => Math.round(n / kel) * kel;
  return { energi: [r(bbKg * 25, 10), r(bbKg * 30, 10)], protein: [r(bbKg * 1.0, 1), r(bbKg * 1.5, 1)] };
}

export interface CatatAsupan { tanggal: string; waktu: WaktuMakan; persen: number }

/** Rata-rata porsi makan UTAMA per tanggal (selingan tak dihitung). null = belum ada catatan makan utama. */
export function rataHarian(catatan: readonly CatatAsupan[]): Map<string, { rata: number; tercatat: number }> {
  const utama = new Set(WAKTU_MAKAN.filter((w) => w.utama).map((w) => w.key));
  const per = new Map<string, number[]>();
  for (const c of catatan) {
    if (!utama.has(c.waktu)) continue;
    const arr = per.get(c.tanggal) ?? [];
    arr.push(c.persen);
    per.set(c.tanggal, arr);
  }
  const out = new Map<string, { rata: number; tercatat: number }>();
  for (const [t, arr] of per) out.set(t, { rata: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length), tercatat: arr.length });
  return out;
}

export type NadaAsupan = "cukup" | "kurang" | "buruk";
export function nadaAsupan(rata: number): NadaAsupan {
  if (rata >= 75) return "cukup";
  if (rata >= 50) return "kurang";
  return "buruk";
}

/** Jumlah hari BERURUTAN terakhir (s.d. hari tercatat terakhir) dengan rata-rata makan utama < 50%. */
export function hariAsupanRendahBeruntun(harian: Map<string, { rata: number }>): number {
  const tgl = [...harian.keys()].sort().reverse();
  let n = 0;
  let sebelumnya: string | null = null;
  for (const t of tgl) {
    if (sebelumnya && selisihHari(t, sebelumnya) !== 1) break;
    if ((harian.get(t)?.rata ?? 100) >= 50) break;
    n++;
    sebelumnya = t;
  }
  return n;
}

/** Selisih hari kalender antara dua "YYYY-MM-DD" (b − a). */
export function selisihHari(a: string, b: string): number {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
}
