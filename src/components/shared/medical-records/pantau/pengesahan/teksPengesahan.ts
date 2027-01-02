import type { KeadaanPengesahan } from "@/lib/intensif/pantau/pengesahan";
import type { PengesahanDTO } from "@/lib/schemas/intensif/pengesahan";
import { waktuSingkat } from "@/lib/time/localTime";

const HARI = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

export const tanggalSingkat = (tanggal: string): string => HARI.format(new Date(`${tanggal}T00:00Z`));

export function tulisPengesahan(
  keadaan: KeadaanPengesahan, { terakhir, akhirAt, boleh }: { terakhir: PengesahanDTO | null; akhirAt: string; boleh: boolean },
): string | null {
  const oleh = terakhir && `${terakhir.dokter}, ${waktuSingkat(terakhir.pada)}`;
  if (keadaan === "Sah") return `Disahkan ${oleh}`;
  if (keadaan === "Berubah") return `Isinya berubah sesudah disahkan ${oleh}`;
  if (keadaan === "Belum") return "Lembar ini belum disahkan dokter";
  return keadaan === "Berjalan" && boleh ? `Lembar ini bisa disahkan sesudah ${waktuSingkat(akhirAt)}` : null;
}
