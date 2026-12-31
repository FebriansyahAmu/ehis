import { z } from "zod";
import {
  DERAJAT_ALERGI, HASIL_MASALAH, JALUR_LAPOR, JAWABAN_DOKTER, KATEGORI_MASALAH, KESUDAHAN, KRITERIA_SERIUS,
  NILAI_KAUSALITAS, PENILAIAN_TERAPI, TINDAKAN_OBAT, type JenisCatatan,
} from "@/lib/farmasi/klinis/katalog";
import { JAWABAN_NARANJO, NARANJO } from "@/lib/farmasi/klinis/naranjo";
import type { DokterKunjunganDTO } from "@/lib/schemas/dokterKunjungan/dokterKunjungan";

export const BATAS_KLINIS = {
  uraian: 2000, tujuan: 300, nama: 200, satuan: 30, frekuensi: 80, nilai: 60, gejala: 80, nomor: 60, parameter: 8, obat: 10, jumlahGejala: 12, alasan: 300,
} as const;

const teks = (maks: number, pesan: string) => z.string().trim().min(1, pesan).max(maks);
const opsional = (maks: number) => z.string().trim().max(maks).optional().transform((v) => v || undefined);
const waktu = z.string().trim().min(1, "Isi waktunya").max(40);
const batasNilai = z.number("Tulis dengan angka").min(-1_000_000, "Angkanya terlalu kecil").max(1_000_000, "Angkanya terlalu besar").nullable();

const ObatInput = z.union([
  z.strictObject({ resepItemId: z.uuid() }),
  z.strictObject({ nama: teks(BATAS_KLINIS.nama, "Isi nama obatnya") }),
]);

const ParameterInput = z
  .object({
    nama: teks(BATAS_KLINIS.nama, "Isi nama parameternya"),
    satuan: z.string().trim().max(BATAS_KLINIS.satuan),
    bawah: batasNilai,
    atas: batasNilai,
    frekuensi: teks(BATAS_KLINIS.frekuensi, "Isi kapan diperiksa"),
  })
  .refine(({ bawah, atas }) => bawah === null || atas === null || bawah <= atas, { path: ["atas"], message: "Batas atas harus lebih besar dari batas bawah" });

const PemantauanInput = z.object({
  jenis: z.literal("Pemantauan"),
  obat: z.array(ObatInput).length(1, "Pilih satu obat yang dipantau"),
  tujuan: teks(BATAS_KLINIS.tujuan, "Isi tujuan terapinya"),
  parameter: z.array(ParameterInput).min(1, "Isi minimal satu parameter").max(BATAS_KLINIS.parameter),
});

const EfekSampingInput = z.object({
  jenis: z.literal("EfekSamping"),
  obat: z.array(ObatInput).min(1, "Pilih obat yang dicurigai").max(BATAS_KLINIS.obat),
  waktu,
  gejala: z.array(teks(BATAS_KLINIS.gejala, "Isi gejalanya")).min(1, "Isi gejala yang muncul").max(BATAS_KLINIS.jumlahGejala),
  uraian: opsional(BATAS_KLINIS.uraian),
  serius: z.array(z.enum(KRITERIA_SERIUS)).max(KRITERIA_SERIUS.length).transform((v) => [...new Set(v)]),
  tindakan: z.enum(TINDAKAN_OBAT, "Pilih tindakan terhadap obat"),
  kesudahan: z.enum(KESUDAHAN, "Pilih kesudahannya"),
  alergi: z.enum(DERAJAT_ALERGI, "Pilih apakah ini reaksi alergi").nullable(),
  kausalitas: z.enum(NILAI_KAUSALITAS).nullable(),
  naranjo: z.partialRecord(z.enum(NARANJO.map((n) => n.kode)), z.enum(JAWABAN_NARANJO)),
});

const MasalahInput = z.object({
  jenis: z.literal("Masalah"),
  obat: z.array(ObatInput).max(BATAS_KLINIS.obat),
  kategori: z.enum(KATEGORI_MASALAH, "Pilih jenis masalahnya"),
  uraian: teks(BATAS_KLINIS.uraian, "Jelaskan masalahnya"),
  rekomendasi: teks(BATAS_KLINIS.uraian, "Isi rekomendasinya"),
  dokterId: z.uuid("Pilih dokter yang diberi tahu"),
});

export const CatatanKlinisInput = z.discriminatedUnion("jenis", [PemantauanInput, EfekSampingInput, MasalahInput]);
export type CatatanKlinisInput = z.infer<typeof CatatanKlinisInput>;
export type CatatanKlinisBody = z.input<typeof CatatanKlinisInput>;
export type InputUntuk<J extends JenisCatatan> = Extract<CatatanKlinisInput, { jenis: J }>;
export type BodyUntuk<J extends JenisCatatan> = Extract<CatatanKlinisBody, { jenis: J }>;

const HasilInput = z.object({
  jenis: z.literal("Hasil"),
  waktu,
  nilai: z.array(z.object({ parameter: z.string().max(40), nilai: teks(BATAS_KLINIS.nilai, "Isi nilainya") })).min(1, "Isi minimal satu nilai").max(BATAS_KLINIS.parameter),
  penilaian: z.enum(PENILAIAN_TERAPI, "Pilih penilaiannya"),
  rekomendasi: opsional(BATAS_KLINIS.uraian),
});

const SelesaiInput = z.object({
  jenis: z.literal("Selesai"),
  waktu,
  catatan: teks(BATAS_KLINIS.alasan, "Isi alasan pemantauan diakhiri"),
});

const PerkembanganInput = z.object({
  jenis: z.literal("Perkembangan"),
  waktu,
  kesudahan: z.enum(KESUDAHAN, "Pilih kesudahannya"),
  kausalitas: z.enum(NILAI_KAUSALITAS).nullable(),
  catatan: opsional(BATAS_KLINIS.uraian),
});

const PelaporanInput = z.object({
  jenis: z.literal("Pelaporan"),
  waktu,
  jalur: z.enum(JALUR_LAPOR, "Pilih tempat melaporkannya"),
  nomor: opsional(BATAS_KLINIS.nomor),
});

const TanggapanInput = z
  .object({
    jenis: z.literal("Tanggapan"),
    waktu,
    jawaban: z.enum(JAWABAN_DOKTER, "Pilih jawaban dokter"),
    hasil: z.enum(HASIL_MASALAH, "Pilih hasilnya"),
    catatan: opsional(BATAS_KLINIS.uraian),
  })
  .refine(({ jawaban, catatan }) => jawaban === "Diterima" || !!catatan, { path: ["catatan"], message: "Tulis alasan dokter" });

export const LanjutanKlinisInput = z.discriminatedUnion("jenis", [HasilInput, SelesaiInput, PerkembanganInput, PelaporanInput, TanggapanInput]);
export type LanjutanKlinisInput = z.infer<typeof LanjutanKlinisInput>;
export type LanjutanKlinisBody = z.input<typeof LanjutanKlinisInput>;

export const HapusKlinisInput = z.object({ alasan: teks(BATAS_KLINIS.alasan, "Isi alasan penghapusan") });
export type HapusKlinisInput = z.infer<typeof HapusKlinisInput>;

export const KlinisParam = z.object({ id: z.uuid("Order resep tidak valid"), catatanId: z.uuid("Catatan tidak valid") });
export const LanjutanParam = KlinisParam.extend({ lanjutanId: z.uuid("Tindak lanjut tidak valid") });

export interface ObatTerkait {
  resepItemId: string | null;
  nama: string;
}

export interface ParameterPantau {
  id: string;
  nama: string;
  satuan: string;
  bawah: number | null;
  atas: number | null;
  frekuensi: string;
}

export type ParameterDicari = Pick<ParameterPantau, "id" | "nama" | "satuan">;

export interface IsiCatatan {
  Pemantauan: { tujuan: string; parameter: ParameterPantau[] };
  EfekSamping: Omit<InputUntuk<"EfekSamping">, "jenis" | "obat">;
  Masalah: Omit<InputUntuk<"Masalah">, "jenis" | "obat"> & { dokter: string };
}

export type AsalHasil = "Lab" | "POCT" | "Tanda vital";

export interface NilaiPantau {
  parameter: string;
  nilai: string;
  asal?: AsalHasil;
  diperiksa?: string;
}

export interface HasilTerakhirDTO {
  parameter: string;
  nilai: string;
  asal: AsalHasil;
  nama: string;
  satuan: string;
  waktu: string;
  satuanSama: boolean;
}

export type IsiLanjutan =
  | Exclude<LanjutanKlinisInput, { jenis: "Hasil" }>
  | (Omit<Extract<LanjutanKlinisInput, { jenis: "Hasil" }>, "nilai"> & { nilai: NilaiPantau[] });

export interface LanjutanDTO {
  id: string;
  waktu: string;
  oleh: string;
  milikSaya: boolean;
  data: IsiLanjutan;
}

export interface CatatanDTO<J extends JenisCatatan = JenisCatatan> {
  id: string;
  jenis: J;
  obat: ObatTerkait[];
  isi: IsiCatatan[J];
  oleh: string;
  milikSaya: boolean;
  pada: string;
  lanjutan: LanjutanDTO[];
}

export type CatatanKlinisDTO = { [J in JenisCatatan]: CatatanDTO<J> }[JenisCatatan];

export interface HasilPemantauanDTO {
  kunjunganId: string;
  datang: string;
  hasil: HasilTerakhirDTO[];
}

export interface EfekSampingObatDTO {
  id: string;
  obat: string;
  zatAktif: string[];
  namaZat: string[];
  gejala: string[];
  serius: boolean;
  waktu: string;
}

export interface EfekSampingLamaDTO extends CatatanDTO<"EfekSamping"> {
  kunjungan: { noKunjungan: string; unit: string; waktu: string };
}

export interface FarmasiKlinisDTO {
  kunjunganId: string;
  catatan: CatatanKlinisDTO[];
  efekLama: EfekSampingLamaDTO[];
  obat: { resepItemId: string; nama: string }[];
  dokter: DokterKunjunganDTO[];
  halangan: Record<JenisCatatan, string | null>;
}
