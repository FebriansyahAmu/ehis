import { awalHari } from "@/lib/antrean/aturan/tanggal";
import type { RentangBentrok } from "@/lib/dal/kunjunganDal";
import { Errors } from "@/lib/errors/appError";
import { BATAS_HARI_BOOKING, batasBooking, bisaUntukHariLain } from "@/lib/kunjungan/mendatang";
import { rsDayKey, rsEndOfDay } from "@/lib/time/rsTime";

export const akhirHari = (waktu: Date): Date => rsEndOfDay(rsDayKey(waktu)) ?? waktu;

const hariMendatang = (waktu: Date, kini: Date): boolean => rsDayKey(waktu) > rsDayKey(kini);

export function pastikanBisaDijadwalkan(unit: string, waktu: Date, kini: Date): void {
  if (!hariMendatang(waktu, kini)) return;
  if (!bisaUntukHariLain(unit)) {
    throw Errors.validation("Hanya kunjungan rawat jalan yang bisa didaftarkan untuk hari lain");
  }
  if (rsDayKey(waktu) > batasBooking(rsDayKey(kini))) {
    throw Errors.validation(`Kunjungan bisa didaftarkan paling jauh ${BATAS_HARI_BOOKING} hari ke depan`);
  }
}

export function rentangBentrok(unit: string, waktu: Date, kini: Date): RentangBentrok {
  const mendatang = hariMendatang(waktu, kini);
  return {
    dari: mendatang ? awalHari(waktu) : undefined,
    sampai: akhirHari(mendatang ? waktu : kini),
    bookingSejak: bisaUntukHariLain(unit) ? awalHari(kini) : undefined,
  };
}
