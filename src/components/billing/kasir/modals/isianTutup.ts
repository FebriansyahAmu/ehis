import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { daftarDraf, jenisDraf } from "@/lib/draf/simpananDraf";

export interface IsianTutup {
  saldo: string | null;
  catatan: string;
}

export const DRAF_TUTUP = jenisDraf<IsianBerdasar<IsianTutup>>("tutup-shift", "Tutup shift");

export const TUTUP_KOSONG: IsianTutup = { saldo: null, catatan: "" };

export function buangTutupSelain(shiftId: string | undefined): void {
  daftarDraf()
    .filter(({ kunci, subjek }) => kunci === DRAF_TUTUP.kunci(subjek) && subjek !== shiftId)
    .forEach(({ subjek }) => DRAF_TUTUP.buang(subjek));
}
