import { tambahHari } from "@/lib/sep/pulangSep";

export const BATAS_HARI_BOOKING = 90;

export const batasBooking = (hariIni: string): string => tambahHari(hariIni, BATAS_HARI_BOOKING);

export const bisaUntukHariLain = (unit: string): boolean => unit === "RawatJalan";
