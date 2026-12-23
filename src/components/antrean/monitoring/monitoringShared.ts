import { STATUS_AKHIR, type StatusAntrean } from "@/lib/schemas/antrean/nilai";

export const ketTanpaTask = (status: StatusAntrean): string =>
  STATUS_AKHIR.includes(status) ? "Tidak dilalui" : "Belum terjadi";

export const fmtJamDetik = (waktu: string | number): string =>
  new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function fmtLama(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} dtk`;
  const menit = Math.round(ms / 60_000);
  if (menit < 60) return `${menit} mnt`;
  const sisa = menit % 60;
  return `${Math.floor(menit / 60)} j${sisa ? ` ${sisa} mnt` : ""}`;
}
