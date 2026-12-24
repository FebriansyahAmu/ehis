import { z } from "zod";
import { normalKode } from "@/lib/antrean/apm/isian";
import { CaraBayar, NoRm, type JenisPasien, type StatusAntrean } from "./nilai";

const tanggalLahir = z.iso.date("Tanggal lahir harus berformat YYYY-MM-DD");
const angka = (pola: RegExp, pesan: string) => z.string().trim().regex(pola, pesan);

export const IdentitasPasienInput = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("noRm"), nomor: NoRm, tanggalLahir }),
  z.object({ jenis: z.literal("nik"), nomor: angka(/^\d{16}$/, "NIK harus 16 angka"), tanggalLahir }),
  z.object({ jenis: z.literal("kartu"), nomor: angka(/^\d{13}$/, "No. kartu BPJS harus 13 angka"), tanggalLahir }),
]);
export type IdentitasPasienInput = z.infer<typeof IdentitasPasienInput>;

export const PasienBaruInput = z.object({
  permintaanId: z.uuid("Permintaan nomor tidak valid"),
  caraBayar: CaraBayar,
  prioritas: z.boolean().default(false),
});
export type PasienBaruInput = z.infer<typeof PasienBaruInput>;

export const PasienLamaInput = z.object({
  identitas: IdentitasPasienInput,
  caraBayar: CaraBayar,
  slotId: z.uuid("Jadwal dokter tidak valid").nullable(),
});
export type PasienLamaInput = z.infer<typeof PasienLamaInput>;

export const KodebookingInput = z.object({
  kodebooking: z
    .string()
    .max(40)
    .transform(normalKode)
    .pipe(z.string().regex(/^[A-Z0-9]{8,32}$/, "Kode booking tidak valid")),
});
export type KodebookingInput = z.infer<typeof KodebookingInput>;

export interface SlotAnjunganDTO {
  slotId: string;
  dokter: string;
  jamMulai: string;
  jamSelesai: string;
  sisaJkn: number;
  sisaNonJkn: number;
  estimasiAt: string;
}

export interface JadwalAnjunganDTO {
  poliId: string;
  kode: string;
  nama: string;
  slots: SlotAnjunganDTO[];
}

export interface KesiapanAnjunganDTO {
  permintaanId: string;
  menerimaNomor: boolean;
  loketPrioritas: boolean;
}

export interface TujuanPasien {
  jenis: "Loket" | "Poli" | "AnjunganFarmasi" | "Farmasi";
  nama: string;
  pos: string | null;
}

export interface TiketDTO {
  kodebooking: string;
  nomor: string;
  tanggal: string;
  jenisPasien: JenisPasien;
  caraBayar: CaraBayar;
  status: StatusAntrean;
  nama: string | null;
  poli: string | null;
  dokter: string | null;
  jamPraktik: { mulai: string; selesai: string } | null;
  estimasiAt: string | null;
  tujuan: TujuanPasien | null;
  diDepan: number | null;
}

export interface PasienAnjunganDTO {
  nama: string;
  caraBayar: CaraBayar;
  slotKontrolId: string | null;
  tiket: TiketDTO | null;
  menungguObat: TiketDTO | null;
}
