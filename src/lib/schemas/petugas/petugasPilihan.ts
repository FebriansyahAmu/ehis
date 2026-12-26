import { z } from "zod";

export interface PetugasPilihanDTO {
  pegawaiId: string;
  nama: string;
  profesi: string;
  diRuangan: boolean;
}

export const KonfirmasiPetugasInput = z.object({
  pegawaiId: z.string().uuid("Pilih petugasnya"),
  sandi: z.string().min(1, "Isi kata sandinya").max(200),
});
export type KonfirmasiPetugasInput = z.infer<typeof KonfirmasiPetugasInput>;

export const BuktiPetugas = z.string().min(20, "Konfirmasi petugas kedua tidak terbaca").max(2000);

export interface BuktiPetugasDTO {
  pegawaiId: string;
  nama: string;
  profesi: string;
  bukti: string;
  sampai: string;
}
