import { searchPatients, type PatientListItemDTO } from "@/lib/api/patients";
import type { DaftarHalaman, SumberHalaman } from "@/lib/daftar/halaman";
import { PER_HALAMAN, type SaringPenjamin, type SaringUbin, type Urut } from "./pasienListShared";

export interface SaringanPasien {
  kata: string;
  penjamin: SaringPenjamin;
  saring: SaringUbin;
  urut: Urut;
}

export type DaftarPasien = DaftarHalaman<PatientListItemDTO>;

export const SARINGAN_AWAL: SaringanPasien = { kata: "", penjamin: "semua", saring: "semua", urut: "terbaru" };

export function sumberPasien({ kata, penjamin, saring, urut }: SaringanPasien): SumberHalaman<PatientListItemDTO> {
  const params = {
    q: kata || undefined,
    penjamin: penjamin === "semua" ? undefined : penjamin,
    saring: saring === "semua" ? undefined : saring,
    urut,
    ringkas: "1" as const,
  };
  return {
    kunci: [penjamin, saring, urut, kata].join("|"),
    sebutan: "pasien",
    perHalaman: PER_HALAMAN,
    ambil: (halaman, signal) => searchPatients({ ...params, ...halaman }, signal),
    idDari: (pasien) => pasien.id,
  };
}
