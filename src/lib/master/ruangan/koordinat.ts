import type { GPS } from "@/components/master/ruangan/ruanganShared";
import type { GpsInput } from "@/lib/schemas/ruangan";

const PASANGAN = /^\s*(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)\s*$/;

const kosong = (isi: string | number): boolean => typeof isi === "string" && isi.trim() === "";

function angka(isi: string | number): number {
  if (typeof isi === "number") return isi;
  return kosong(isi) ? NaN : Number(isi.trim().replace(",", "."));
}

export const gpsTerisi = (gps: GPS | undefined): gps is GPS => !!gps && !(kosong(gps.lat) && kosong(gps.lng));

export const gpsInput = (gps: GPS | undefined): GpsInput | null => (gpsTerisi(gps) ? { lat: angka(gps.lat), lng: angka(gps.lng) } : null);

export function isiKoordinat(lama: GPS | undefined, medan: keyof GPS, teks: string): GPS | undefined {
  const [, lat, lng] = PASANGAN.exec(teks) ?? [];
  const gps = lat && lng ? { lat, lng } : { ...(lama ?? { lat: "", lng: "" }), [medan]: teks };
  return gpsTerisi(gps) ? gps : undefined;
}
