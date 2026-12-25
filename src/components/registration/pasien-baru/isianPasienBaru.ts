import type { PatientMaster } from "@/lib/data";
import { jenisDraf, type Draf } from "@/lib/draf/simpananDraf";
import { INITIAL_FORM, type FormState } from "./pasienBaruTypes";

export interface PasienBaruPrefill {
  nik?: string;
  nama?: string;
  tglLahir?: string;
  noHp?: string;
  gender?: "L" | "P";
  penjamin?: PatientMaster["penjamin"];
}

export interface IsianPasienBaru {
  form: FormState;
  awal: FormState;
  step: number;
}

export interface CatatanIsian {
  dilanjutkan: boolean;
  draf: Draf<IsianPasienBaru>;
}

export const SUBJEK_UMUM = "umum";
export const DRAF_PASIEN_BARU = jenisDraf<IsianPasienBaru>("pasien-baru", "Pendaftaran pasien baru");

export function isianAwal(prefill?: PasienBaruPrefill): IsianPasienBaru {
  const form: FormState = {
    ...INITIAL_FORM,
    nik: (prefill?.nik ?? "").replace(/\D/g, "").slice(0, 16),
    namaLengkap: (prefill?.nama ?? "").toUpperCase(),
    tanggalLahir: /^\d{4}-\d{2}-\d{2}$/.test(prefill?.tglLahir ?? "") ? (prefill?.tglLahir as string) : "",
    noHp: prefill?.noHp ?? "",
    gender: prefill?.gender ?? "",
  };
  return { form, awal: form, step: 1 };
}

const milikPasien = ({ form, awal }: IsianPasienBaru, kunci: string): boolean =>
  [form.nik, form.namaLengkap, awal.nik, awal.namaLengkap].includes(kunci);

export function bukaIsian(
  draf: Draf<IsianPasienBaru> | null,
  prefill?: PasienBaruPrefill,
): { isian: IsianPasienBaru; catatan: CatatanIsian | null } {
  const baru = isianAwal(prefill);
  if (!draf) return { isian: baru, catatan: null };
  const kunci = baru.form.nik || baru.form.namaLengkap;
  const dilanjutkan = !kunci || milikPasien(draf.isi, kunci);
  return { isian: dilanjutkan ? draf.isi : baru, catatan: { dilanjutkan, draf } };
}
