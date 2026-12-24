import { pesanGalat } from "@/components/shared/GalatMuat";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";

const ditolakServer = (e: unknown): boolean => e instanceof ApiError && e.status >= 400 && e.status < 500;

export function kabarkanGagalCatat(jenis: string, e: unknown): void {
  if (ditolakServer(e)) toast.error(`${jenis} tidak tercatat`, pesanGalat(e));
  else toast.warning(`${jenis} belum pasti tercatat`, "Periksa riwayat pembayarannya dahulu sebelum mencatat lagi");
}
