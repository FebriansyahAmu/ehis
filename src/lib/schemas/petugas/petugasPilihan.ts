import { z } from "zod";
import { Pin } from "@/lib/auth/pin";

export interface PetugasPilihanDTO {
  pegawaiId: string;
  nama: string;
  profesi: string;
  diRuangan: boolean;
  punyaPin: boolean;
}

export const KonfirmasiPetugasInput = z.object({
  pegawaiId: z.string().uuid("Pilih petugasnya"),
  pin: Pin,
  sandi: z.string().min(1, "Isi kata sandi akun").max(200).optional(),
});
export type KonfirmasiPetugasInput = z.infer<typeof KonfirmasiPetugasInput>;

export const BuktiPetugas = z.string().min(20, "Konfirmasi petugas tidak terbaca").max(2000);

export interface BuktiPetugasDTO {
  pegawaiId: string;
  nama: string;
  profesi: string;
  bukti: string;
  sampai: string;
}
