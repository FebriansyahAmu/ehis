// Zod input + DTO — tab Terapi (cairan infus · oksigen · transfusi darah), IGD/RI/RJ.
//   GET    /kunjungan/:id/terapi                              → daftar terapi + catatan
//   POST   /kunjungan/:id/terapi                              → instruksi baru (201)
//   DELETE /kunjungan/:id/terapi/:itemId                      → hapus lunak (penulis, belum ada catatan)
//   POST   /kunjungan/:id/terapi/:itemId/akhiri               → selesai / dihentikan (sekali)
//   POST   /kunjungan/:id/terapi/:itemId/catatan              → catatan pelaksanaan (append)
//   DELETE /kunjungan/:id/terapi/:itemId/catatan/:catatanId   → hapus catatan terakhir (penulis)
// Skema data per jenis DIPAKAI JUGA form (pesan galat sama dengan server). Aturan katalog: lib/terapi.

import { z } from "zod";
import { BATAS_TERLEBAR } from "@/lib/vital/batas";
import {
  AKSES_VASKULAR, ALASAN_LEPAS_INFUS, ALAT_O2, BATAS, CAIRAN, CARA_ALIR, FASE_OBSERVASI, GEJALA_REAKSI, GOL_ABO,
  JENIS_CATATAN, KOMPONEN_DARAH, MENIT_MAKS_KANTONG, RHESUS, SUMBER_INSTRUKSI, TARGET_SPO2, TINDAKAN_REAKSI, TUJUAN_CAIRAN,
  CATATAN_PER_JENIS, galatAlatO2,
  type JenisCatatan, type JenisTerapi, type StatusTerapi, type SumberInstruksi,
} from "@/lib/terapi/katalogTerapi";

const Teks = (max: number) => z.string().trim().max(max);
const Wajib = (label: string, max: number) => z.string().trim().min(1, `${label} wajib diisi`).max(max);
const Angka = (label: string, min: number, max: number, opts: { int?: boolean } = {}) => {
  const n = z.number({ error: `${label} wajib diisi` });
  return (opts.int ? n.int(`${label} harus bilangan bulat`) : n).min(min, `${label} minimal ${min}`).max(max, `${label} maksimal ${max}`);
};
const Waktu = z.string().trim().min(1, "Jam wajib diisi").max(40);

// ── Instruksi per jenis ─────────────────────────────────────────────────────
export const InstruksiCairan = z
  .object({
    tujuan: z.enum(TUJUAN_CAIRAN, { error: "Pilih tujuan terapi cairan" }),
    cairan: z.enum(CAIRAN, { error: "Pilih jenis cairan" }),
    cairanLain: Teks(BATAS.nama).optional(),
    volumeMl: Angka("Volume per kolf", 10, 5000, { int: true }),
    jumlahKolf: Angka("Jumlah kolf", 1, 20, { int: true }),
    mlPerJam: Angka("Kecepatan", 1, 2000),
    alir: z.enum(CARA_ALIR, { error: "Pilih cara alir" }),
    akses: z.enum(AKSES_VASKULAR, { error: "Pilih akses vaskular" }),
    aditif: Teks(200).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.cairan === "Lainnya" && !v.cairanLain?.trim()) ctx.addIssue({ code: "custom", path: ["cairanLain"], message: "Tulis nama cairan" });
  });
export type InstruksiCairan = z.infer<typeof InstruksiCairan>;

const O2Dasar = {
  alat: z.enum(ALAT_O2, { error: "Pilih alat oksigen" }),
  flow: Angka("Aliran", 0.5, 60),
  fio2: z.number().int().min(21).max(100).nullable().optional(),
};
const refineAlat = (v: { alat: (typeof ALAT_O2)[number]; flow: number; fio2?: number | null }, ctx: z.RefinementCtx) => {
  const g = galatAlatO2(v.alat, v.flow, v.fio2);
  if (g) ctx.addIssue({ code: "custom", path: [g.startsWith("FiO2") || g.startsWith("Pilih FiO2") ? "fio2" : "flow"], message: g });
};

export const InstruksiOksigen = z
  .object({
    target: z.enum(TARGET_SPO2, { error: "Pilih target SpO2" }),
    targetMin: z.number().int().min(80).max(100).optional(),
    targetMax: z.number().int().min(80).max(100).optional(),
    ...O2Dasar,
    titrasi: Teks(300).optional(),
  })
  .superRefine((v, ctx) => {
    refineAlat(v, ctx);
    if (v.target === "Lainnya") {
      if (v.targetMin == null || v.targetMax == null) ctx.addIssue({ code: "custom", path: ["targetMin"], message: "Isi rentang target SpO2" });
      else if (v.targetMin >= v.targetMax) ctx.addIssue({ code: "custom", path: ["targetMax"], message: "Batas atas harus lebih besar" });
    }
  });
export type InstruksiOksigen = z.infer<typeof InstruksiOksigen>;

export const InstruksiTransfusi = z.object({
  komponen: z.enum(KOMPONEN_DARAH, { error: "Pilih komponen darah" }),
  golAbo: z.enum(GOL_ABO, { error: "Pilih golongan darah" }),
  rhesus: z.enum(RHESUS, { error: "Pilih rhesus" }),
  jumlahKantong: Angka("Jumlah kantong", 1, 20, { int: true }),
  menitPerKantong: Angka("Lama per kantong", 5, MENIT_MAKS_KANTONG, { int: true }),
  labPra: Teks(200).optional(),
  premedikasi: Teks(200).optional(),
});
export type InstruksiTransfusi = z.infer<typeof InstruksiTransfusi>;

export type InstruksiTerapi = InstruksiCairan | InstruksiOksigen | InstruksiTransfusi;

const Umum = {
  indikasi: Wajib("Indikasi", BATAS.indikasi),
  sumber: z.enum(SUMBER_INSTRUKSI),
  dokterInstruksiId: z.string().uuid().optional(),
  /** Jam instruksi (dinding RS) — kosong = jam simpan. */
  waktu: Teks(40).optional(),
};

export const BuatTerapiInput = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("Cairan"), instruksi: InstruksiCairan, ...Umum }),
  z.object({ jenis: z.literal("Oksigen"), instruksi: InstruksiOksigen, ...Umum }),
  z.object({ jenis: z.literal("Transfusi"), instruksi: InstruksiTransfusi, ...Umum }),
]);
export type BuatTerapiInput = z.infer<typeof BuatTerapiInput>;

// ── Data catatan per jenis ─────────────────────────────────────────────────
export const Ttv = z.object({
  suhu: Angka("Suhu", ...BATAS_TERLEBAR.suhu),
  nadi: Angka("Nadi", ...BATAS_TERLEBAR.nadi, { int: true }),
  sistolik: Angka("Sistolik", ...BATAS_TERLEBAR.tdSistolik, { int: true }),
  diastolik: Angka("Diastolik", ...BATAS_TERLEBAR.tdDiastolik, { int: true }),
  rr: Angka("Napas", ...BATAS_TERLEBAR.respirasi, { int: true }),
  spo2: Angka("SpO2", ...BATAS_TERLEBAR.spo2, { int: true }).optional(),
});
export type Ttv = z.infer<typeof Ttv>;

const UKURAN_KANULA = [14, 16, 18, 20, 22, 24, 26] as const;

const CairanMulai = z.object({
  lokasi: Wajib("Lokasi kanula", 120),
  ukuranG: z.number().refine((n) => (UKURAN_KANULA as readonly number[]).includes(n), "Pilih ukuran kanula"),
  kolfKe: Angka("Kolf ke", 1, 50, { int: true }),
  mlPerJam: Angka("Kecepatan", 1, 2000),
});
const CairanObservasi = z.object({ skorVip: Angka("Skor VIP", 0, 5, { int: true }), mlPerJam: Angka("Kecepatan", 1, 2000).optional() });
const CairanUbah = z
  .object({ aksi: z.enum(["Ganti_Kolf", "Ubah_Kecepatan"]), kolfKe: Angka("Kolf ke", 1, 50, { int: true }).optional(), mlPerJam: Angka("Kecepatan", 1, 2000) })
  .superRefine((v, ctx) => {
    if (v.aksi === "Ganti_Kolf" && v.kolfKe == null) ctx.addIssue({ code: "custom", path: ["kolfKe"], message: "Kolf ke wajib diisi" });
  });
const CairanLepas = z.object({ alasan: z.enum(ALASAN_LEPAS_INFUS, { error: "Pilih alasan lepas infus" }), skorVip: Angka("Skor VIP", 0, 5, { int: true }).optional() });

const O2Catat = z.object({ ...O2Dasar, spo2: Angka("SpO2", 50, 100, { int: true }), rr: Angka("Napas", 4, 80, { int: true }).optional() }).superRefine(refineAlat);
const O2Lepas = z.object({ spo2Udara: Angka("SpO2 udara ruang", 50, 100, { int: true }) });

const TransfusiMulai = z.object({
  kantongKe: Angka("Kantong ke", 1, 20, { int: true }),
  nomorKantong: Wajib("Nomor kantong", 60),
  golAbo: z.enum(GOL_ABO, { error: "Pilih golongan kantong" }),
  rhesus: z.enum(RHESUS, { error: "Pilih rhesus kantong" }),
  kedaluwarsa: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal kedaluwarsa wajib diisi"),
  identitasCocok: z.literal(true, { error: "Identitas pasien harus dicocokkan" }),
  kantongLayak: z.literal(true, { error: "Kondisi kantong harus diperiksa" }),
  crossmatchCocok: z.literal(true, { error: "Hasil uji silang harus kompatibel" }),
  pemeriksaKedua: Wajib("Petugas pemeriksa kedua", BATAS.nama),
  ttv: Ttv,
});
const TransfusiObservasi = z.object({ fase: z.enum(FASE_OBSERVASI, { error: "Pilih fase pengamatan" }), ttv: Ttv });
const TransfusiReaksi = z
  .object({
    gejala: z.array(z.enum(GEJALA_REAKSI)).min(1, "Pilih minimal satu gejala"),
    gejalaLain: Teks(200).optional(),
    tindakan: z.array(z.enum(TINDAKAN_REAKSI)),
    ttv: Ttv.optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.tindakan.includes("Transfusi_Dihentikan")) ctx.addIssue({ code: "custom", path: ["tindakan"], message: "Transfusi wajib dihentikan saat dicurigai reaksi" });
    if (v.gejala.includes("Lainnya") && !v.gejalaLain?.trim()) ctx.addIssue({ code: "custom", path: ["gejalaLain"], message: "Tulis gejala lain" });
  });
const TransfusiLepas = z.object({ volumeMl: Angka("Volume masuk", 1, 1000, { int: true }).optional(), ttv: Ttv });

const DATA_CATATAN = {
  Cairan: { Mulai: CairanMulai, Observasi: CairanObservasi, Ubah: CairanUbah, Lepas: CairanLepas },
  Oksigen: { Mulai: O2Catat, Observasi: O2Catat, Ubah: O2Catat, Lepas: O2Lepas },
  Transfusi: { Mulai: TransfusiMulai, Observasi: TransfusiObservasi, Reaksi: TransfusiReaksi, Lepas: TransfusiLepas },
} satisfies Record<JenisTerapi, Partial<Record<JenisCatatan, z.ZodType>>>;

export type GalatIsian = Record<string, string>;

/** Validasi data catatan menurut jenis terapi & jenis catatan (form + server). */
export function parseDataCatatan(
  jenisTerapi: JenisTerapi,
  jenisCatatan: JenisCatatan,
  data: unknown,
): { ok: true; data: Record<string, unknown> } | { ok: false; galat: GalatIsian } {
  if (!CATATAN_PER_JENIS[jenisTerapi].includes(jenisCatatan)) return { ok: false, galat: { jenis: "Jenis catatan tidak berlaku untuk terapi ini" } };
  const skema = (DATA_CATATAN[jenisTerapi] as Partial<Record<JenisCatatan, z.ZodType>>)[jenisCatatan]!;
  const r = skema.safeParse(data);
  if (r.success) return { ok: true, data: r.data as Record<string, unknown> };
  return { ok: false, galat: kumpulGalat(r.error) };
}

/** Galat Zod → { "path.a": pesan } (pesan pertama per path). */
export function kumpulGalat(err: z.ZodError): GalatIsian {
  const out: GalatIsian = {};
  for (const i of err.issues) {
    const k = i.path.join(".") || "_";
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** Validasi instruksi (form) — galat per path. */
export function parseInstruksi(jenis: JenisTerapi, instruksi: unknown) {
  const skema = jenis === "Cairan" ? InstruksiCairan : jenis === "Oksigen" ? InstruksiOksigen : InstruksiTransfusi;
  const r = skema.safeParse(instruksi);
  return r.success ? ({ ok: true, data: r.data } as const) : ({ ok: false, galat: kumpulGalat(r.error) } as const);
}

export const CatatTerapiInput = z.object({
  jenis: z.enum(JENIS_CATATAN),
  waktu: Waktu,
  data: z.record(z.string(), z.unknown()),
  catatan: Teks(BATAS.catatan).optional(),
  expectedVersion: z.number().int().min(0),
});
export type CatatTerapiInput = z.infer<typeof CatatTerapiInput>;

export const AkhiriTerapiInput = z
  .object({
    status: z.enum(["Selesai", "Dihentikan"]),
    alasan: Teks(BATAS.alasan).optional(),
    sumber: z.enum(SUMBER_INSTRUKSI).optional(),
    dokterInstruksiId: z.string().uuid().optional(),
    waktu: Teks(40).optional(),
    expectedVersion: z.number().int().min(0),
  })
  .superRefine((v, ctx) => {
    if (v.status === "Dihentikan" && (v.alasan?.trim().length ?? 0) < BATAS.alasanMin) {
      ctx.addIssue({ code: "custom", path: ["alasan"], message: `Alasan dihentikan minimal ${BATAS.alasanMin} karakter` });
    }
  });
export type AkhiriTerapiInput = z.infer<typeof AkhiriTerapiInput>;

export const HapusInput = z.object({ alasan: z.string().trim().min(BATAS.alasanMin, `Alasan minimal ${BATAS.alasanMin} karakter`).max(BATAS.alasan) });
export type HapusInput = z.infer<typeof HapusInput>;

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });
export const CatatanParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid(), catatanId: z.string().uuid() });

// ── DTO ───────────────────────────────────────────────────────────────────────
export interface CatatanTerapiDTO {
  id: string;
  jenis: JenisCatatan;
  waktu: string;
  data: Record<string, unknown>;
  catatan: string | null;
  oleh: string;
  milikSaya: boolean;
}

interface TerapiDasarDTO {
  id: string;
  dariIgd: boolean;
  indikasi: string;
  sumber: SumberInstruksi;
  dokterInstruksi: string;
  instruksiAt: string;
  ditulisOleh: string;
  status: StatusTerapi;
  berakhirAt: string | null;
  berakhirOleh: string | null;
  alasanBerakhir: string | null;
  version: number;
  milikSaya: boolean;
  /** Urut waktu naik. */
  catatan: CatatanTerapiDTO[];
}

export type TerapiDTO =
  | (TerapiDasarDTO & { jenis: "Cairan"; instruksi: InstruksiCairan })
  | (TerapiDasarDTO & { jenis: "Oksigen"; instruksi: InstruksiOksigen })
  | (TerapiDasarDTO & { jenis: "Transfusi"; instruksi: InstruksiTransfusi });

export interface TerapiStateDTO {
  items: TerapiDTO[];
  kunjunganStatus: string;
  kunjunganMulaiAt: string;
}
