import { z } from "zod";

export const PIN_PANJANG = 6;

const UMUM = new Set(["112233", "332211", "147258", "258369", "159753", "789456", "456789", "102030", "123321", "654123", "135790", "246810"]);

export const Pin = z.string().regex(/^\d{6}$/, `PIN terdiri dari ${PIN_PANJANG} angka`);

const berulang = (pin: string): boolean => /^(\d{1,3})\1+$/.test(pin);

function berurutan(pin: string): boolean {
  const langkah = Number(pin[1]) - Number(pin[0]);
  return Math.abs(langkah) === 1 && [...pin].every((angka, i) => i === 0 || (Number(angka) - Number(pin[i - 1]) + 10) % 10 === (langkah + 10) % 10);
}

function bentukTanggal(tanggal: string): string[] {
  const [tahun, bulan, hari] = tanggal.slice(0, 10).split("-");
  const pendek = tahun.slice(2);
  return [`${hari}${bulan}${pendek}`, `${pendek}${bulan}${hari}`, `${bulan}${hari}${pendek}`, `${bulan}${tahun}`, `${tahun}${bulan}`];
}

export function galatPin(pin: string, tanggalLahir?: string | null): string | null {
  const bentuk = Pin.safeParse(pin);
  if (!bentuk.success) return bentuk.error.issues[0].message;
  if (berulang(pin) || berurutan(pin) || UMUM.has(pin)) return "PIN ini terlalu mudah ditebak. Hindari angka berurutan atau berulang";
  return tanggalLahir && bentukTanggal(tanggalLahir).includes(pin) ? "Jangan memakai tanggal lahir sebagai PIN" : null;
}
