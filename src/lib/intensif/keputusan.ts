import { ALASAN_HENTI, type AlasanHenti } from "@/lib/resep/henti";

export const KEPUTUSAN_OBAT = ["Lanjut", "Tunda", "Stop"] as const;
export type KeputusanObat = (typeof KEPUTUSAN_OBAT)[number];

export const ALASAN_STOP = ALASAN_HENTI.filter((a) => a !== "Ditunda");

export const keputusanKeluar = ({ obatList }: { obatList: readonly { acuanId: string | null }[] }): boolean => obatList.some(({ acuanId }) => acuanId !== null);

export interface IsiKeputusan {
  keputusan: KeputusanObat | null;
  alasan: AlasanHenti | null;
  catatan: string;
}

export function galatKeputusan({ keputusan, alasan, catatan }: IsiKeputusan): string | null {
  const tertulis = catatan.trim() !== "";
  if (!keputusan) return "Pilih lanjut, tunda, atau berhenti";
  if (keputusan === "Tunda" && !tertulis) return "Tulis alasannya dan kapan dinilai lagi";
  if (keputusan !== "Stop") return null;
  if (!alasan) return "Pilih alasan berhenti";
  return alasan === "Lainnya" && !tertulis ? "Tulis alasan berhentinya" : null;
}
