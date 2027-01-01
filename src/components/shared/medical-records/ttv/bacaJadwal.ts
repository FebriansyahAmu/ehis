import { jamLokal } from "@/lib/time/localTime";
import { fmtDurasi } from "@/lib/time/durasi";
import { menitLewat } from "@/lib/vital/jadwal";

export function bacaJadwal(jatuhTempoAt: Date | null, kini: Date): { lewat: boolean; teks: string } {
  if (!jatuhTempoAt) return { lewat: false, teks: "Belum ada pengukuran pertama" };
  if (kini < jatuhTempoAt) return { lewat: false, teks: `Berikutnya jam ${jamLokal(jatuhTempoAt)}` };
  const menit = menitLewat(jatuhTempoAt, kini);
  return { lewat: true, teks: menit > 0 ? `Terlambat ${fmtDurasi(menit)}, ukur sekarang` : "Waktunya diukur" };
}
