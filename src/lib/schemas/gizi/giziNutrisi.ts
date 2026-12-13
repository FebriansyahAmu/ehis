// Zod + DTO — tab Gizi & Nutrisi (Rawat Inap). Tiga catatan:
//   1. Instruksi diet  (≈ FHIR NutritionOrder intent=order) — satu yang berlaku; instruksi baru
//      otomatis mengganti yang lama, bisa dihentikan dengan alasan.
//   2. Asuhan gizi     (PAGT/ADIME oleh dietisien) — catatan append-only.
//   3. Asupan makan    (porsi dihabiskan per waktu makan, Comstock) — terbaru per slot berlaku.
// Kosakata dari katalog bersama lib/gizi/katalogGizi (dipakai juga UI).

import { z } from "zod";
import {
  JENIS_DIET, BENTUK_KEYS, RUTE_OPSI, JALUR_ENTERAL, ZAT_GIZI, WAKTU_KEYS, NILAI_PORSI, ALASAN_KEYS,
  GLIM_FENOTIP_KEYS, GLIM_ETIOLOGI_KEYS,
  type BentukKey, type Rute, type JalurEnteral, type ZatKey, type WaktuMakan, type AlasanKey,
  type GlimFenotip, type GlimEtiologi, type Keparahan,
} from "@/lib/gizi/katalogGizi";

const optStr = (max: number) =>
  z.string().trim().max(max, `Maksimal ${max} karakter`).optional().transform((v) => (v ? v : undefined));
const optNum = (min: number, max: number, label: string) =>
  z.number({ error: `${label} harus angka` }).min(min, `${label} minimal ${min}`).max(max, `${label} terlalu besar`).optional();
const TANGGAL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");

const DIET_KEYS = JENIS_DIET.map((d) => d.key) as [string, ...string[]];

// ── 1. Instruksi diet ─────────────────────────────────────────────────────────
export const EnteralInput = z.object({
  jalur: z.enum(JALUR_ENTERAL),
  formula: z.string().trim().min(1, "Nama formula wajib diisi").max(120),
  volumeMl: z.number({ error: "Volume wajib diisi angka" }).int("Volume harus bilangan bulat").min(10, "Volume minimal 10 mL").max(1000, "Volume per pemberian terlalu besar"),
  frekuensi: z.number({ error: "Frekuensi wajib diisi angka" }).int("Frekuensi harus bilangan bulat").min(1, "Frekuensi minimal 1 kali").max(24, "Frekuensi terlalu besar"),
  kecepatanMlJam: optNum(1, 300, "Kecepatan"),
  densitas: optNum(0.3, 3, "Densitas kalori"),
});
export type EnteralInput = z.infer<typeof EnteralInput>;

const TargetInput = z.object(
  Object.fromEntries(ZAT_GIZI.map((g) => [g.key, optNum(0, g.maks, g.label)])) as Record<ZatKey, ReturnType<typeof optNum>>,
);

export const InstruksiDietInput = z.object({
  waktuMulai: optStr(40),
  puasa: z.boolean().default(false),
  alasanPuasa: optStr(300),
  jenisDiet: z.array(z.enum(DIET_KEYS)).max(4, "Maksimal 4 jenis diet").default([]),
  jenisDietLain: optStr(120),
  bentuk: z.enum(BENTUK_KEYS).optional(),
  rute: z.enum(RUTE_OPSI).default("oral"),
  enteral: EnteralInput.optional(),
  frekuensiUtama: z.number().int().min(0).max(6).default(3),
  frekuensiSelingan: z.number().int().min(0).max(6).default(2),
  target: TargetInput.default({}),
  pantangan: optStr(500),
  instruksi: optStr(1000),
}).superRefine((v, ctx) => {
  if (v.puasa) {
    if (!v.alasanPuasa) ctx.addIssue({ code: "custom", path: ["alasanPuasa"], message: "Alasan puasa wajib diisi" });
    return;
  }
  if (v.rute !== "enteral" && !v.bentuk) ctx.addIssue({ code: "custom", path: ["bentuk"], message: "Pilih bentuk makanan" });
  if (v.rute !== "oral" && !v.enteral) ctx.addIssue({ code: "custom", path: ["enteral"], message: "Lengkapi formula enteral" });
});
export type InstruksiDietInput = z.input<typeof InstruksiDietInput>;
export type InstruksiDietParsed = z.output<typeof InstruksiDietInput>;

export const HentikanInput = z.object({ alasan: z.string().trim().min(3, "Alasan wajib diisi").max(300) });
export type HentikanInput = z.infer<typeof HentikanInput>;

export type StatusInstruksi = "aktif" | "diganti" | "dihentikan";

export interface InstruksiDietDTO {
  id: string;
  waktuMulai: string; // ISO
  puasa: boolean;
  alasanPuasa: string | null;
  jenisDiet: string[];
  jenisDietLain: string | null;
  bentuk: BentukKey | null;
  rute: Rute;
  enteral: (Omit<EnteralInput, "jalur"> & { jalur: JalurEnteral }) | null;
  frekuensiUtama: number;
  frekuensiSelingan: number;
  target: Partial<Record<ZatKey, number>>;
  pantangan: string | null;
  instruksi: string | null;
  pemberi: string;
  pemberiProfesi: string;
  status: StatusInstruksi;
  berakhirAt: string | null;
  alasanHenti: string | null;
  dihentikanOleh: string | null;
  createdAt: string;
}

// ── 2. Asuhan gizi (ADIME) ───────────────────────────────────────────────────
export const DiagnosisGiziInput = z.object({
  kode: optStr(12),
  masalah: z.string().trim().min(3, "Problem (P) wajib diisi").max(200),
  etiologi: z.string().trim().min(3, "Etiologi (E) wajib diisi").max(300),
  tanda: z.string().trim().min(3, "Tanda/gejala (S) wajib diisi").max(300),
});
export type DiagnosisGiziInput = z.infer<typeof DiagnosisGiziInput>;

export const AsuhanGiziInput = z.object({
  waktu: optStr(40),
  bb: optNum(0.3, 500, "Berat badan"),
  tb: optNum(20, 300, "Tinggi badan"),
  lla: optNum(5, 80, "Lingkar lengan atas"),
  bbBiasa: optNum(0.3, 500, "Berat badan biasa"),
  biokimia: optStr(1000),
  klinis: optStr(1000),
  riwayatGizi: optStr(1500),
  riwayatPersonal: optStr(1000),
  glimFenotip: z.array(z.enum(GLIM_FENOTIP_KEYS)).default([]),
  glimEtiologi: z.array(z.enum(GLIM_ETIOLOGI_KEYS)).default([]),
  keparahan: z.enum(["sedang", "berat"]).optional(),
  kebutuhanEnergi: optNum(0, 6000, "Kebutuhan energi"),
  kebutuhanProtein: optNum(0, 400, "Kebutuhan protein"),
  kebutuhanCairan: optNum(0, 10000, "Kebutuhan cairan"),
  diagnosis: z.array(DiagnosisGiziInput).min(1, "Tulis minimal 1 diagnosis gizi").max(5, "Maksimal 5 diagnosis gizi"),
  tujuan: optStr(600),
  rencana: optStr(1000),
  edukasi: z.boolean().default(false),
  konseling: z.boolean().default(false),
  indikatorMonev: optStr(600),
  evaluasiTanggal: TANGGAL.optional(),
}).superRefine((v, ctx) => {
  const malnutrisi = v.glimFenotip.length > 0 && v.glimEtiologi.length > 0;
  if (malnutrisi && !v.keparahan) ctx.addIssue({ code: "custom", path: ["keparahan"], message: "Tentukan derajat malnutrisi" });
});
export type AsuhanGiziInput = z.input<typeof AsuhanGiziInput>;
export type AsuhanGiziParsed = z.output<typeof AsuhanGiziInput>;

export interface AsuhanGiziDTO {
  id: string;
  waktu: string;
  bb: number | null;
  tb: number | null;
  imt: number | null;
  lla: number | null;
  bbBiasa: number | null;
  biokimia: string | null;
  klinis: string | null;
  riwayatGizi: string | null;
  riwayatPersonal: string | null;
  glimFenotip: GlimFenotip[];
  glimEtiologi: GlimEtiologi[];
  malnutrisi: boolean;
  keparahan: Keparahan | null;
  kebutuhanEnergi: number | null;
  kebutuhanProtein: number | null;
  kebutuhanCairan: number | null;
  diagnosis: { kode: string | null; masalah: string; etiologi: string; tanda: string }[];
  tujuan: string | null;
  rencana: string | null;
  edukasi: boolean;
  konseling: boolean;
  indikatorMonev: string | null;
  evaluasiTanggal: string | null;
  petugas: string;
  petugasProfesi: string;
  createdAt: string;
}

// ── 3. Asupan makan ───────────────────────────────────────────────────────────
export const AsupanInput = z.object({
  tanggal: TANGGAL,
  waktu: z.enum(WAKTU_KEYS),
  persen: z.number().int().refine((n) => NILAI_PORSI.includes(n), "Porsi tidak dikenal"),
  alasan: z.array(z.enum(ALASAN_KEYS)).max(4).default([]),
  catatan: optStr(300),
});
export type AsupanInput = z.input<typeof AsupanInput>;

export interface AsupanDTO {
  id: string;
  tanggal: string;
  waktu: WaktuMakan;
  persen: number;
  alasan: AlasanKey[];
  catatan: string | null;
  pencatat: string;
  createdAt: string;
}

/** DELETE ?tanggal=&waktu= — hapus catatan satu slot makan (salah input). */
export const AsupanSlotQuery = z.object({ tanggal: TANGGAL, waktu: z.enum(WAKTU_KEYS) });
export type AsupanSlotQuery = z.infer<typeof AsupanSlotQuery>;

// ── Agregat GET ───────────────────────────────────────────────────────────────
export interface GiziNutrisiDTO {
  instruksi: InstruksiDietDTO[]; // terbaru dulu; paling banyak satu berstatus "aktif"
  asuhan: AsuhanGiziDTO[];       // terbaru dulu
  asupan: AsupanDTO[];           // terbaru per (tanggal, waktu)
}

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });
