import { galatSelisih, kasSeharusnya, type KasShift } from "@/lib/billing/kasShift";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { daftarDraf, jenisDraf } from "@/lib/draf/simpananDraf";

export interface IsianTutup {
  saldo: string;
  catatan: string;
}

export const DRAF_TUTUP = jenisDraf<IsianBerdasar<IsianTutup>>("tutup-shift", "Tutup shift");

export const TUTUP_KOSONG: IsianTutup = { saldo: "", catatan: "" };

export interface HitunganKas {
  uangDiLaci: number;
  seharusnya: number;
  selisih: number;
}

export function hitungKas({ saldo }: IsianTutup, shift: KasShift): HitunganKas | null {
  if (saldo === "") return null;
  const uangDiLaci = Number(saldo);
  const seharusnya = kasSeharusnya(shift);
  return { uangDiLaci, seharusnya, selisih: uangDiLaci - seharusnya };
}

export interface GalatTutup {
  saldo?: string;
  catatan?: string;
}

export function periksaTutup({ catatan }: IsianTutup, kas: HitunganKas | null): GalatTutup {
  if (!kas) return { saldo: "Hitung uang di laci, lalu isi jumlahnya. Isi 0 bila laci kosong" };
  const galat = galatSelisih(kas.selisih, catatan);
  return galat ? { catatan: galat } : {};
}

export function buangTutupSelain(shiftId: string | undefined): void {
  daftarDraf()
    .filter(({ kunci, subjek }) => kunci === DRAF_TUTUP.kunci(subjek) && subjek !== shiftId)
    .forEach(({ subjek }) => DRAF_TUTUP.buang(subjek));
}
