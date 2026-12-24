import { SEBELUM_POLI } from "@/lib/antrean/aturan/alur";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";

export type RJOrderStatus =
  | "Belum_Hadir"
  | "Order_Masuk"
  | "Dipanggil"
  | "Dilayani"
  | "Selesai"
  | "Dikembalikan_Admisi";

export interface StatusKunjunganRJ {
  status: string;
  callState?: string | null;
  statusAntrean?: StatusAntrean | null;
}

const belumSampaiPoli = (status: StatusAntrean | null | undefined): boolean => !!status && SEBELUM_POLI.includes(status);

export function statusRJ({ status, callState, statusAntrean }: StatusKunjunganRJ): RJOrderStatus {
  switch (status) {
    case "Registered":
      return belumSampaiPoli(statusAntrean) ? "Belum_Hadir" : "Order_Masuk";
    case "Queued":
      return callState === "Dipanggil" ? "Dipanggil" : "Order_Masuk";
    case "InService":
      return "Dilayani";
    case "Cancelled":
      return "Dikembalikan_Admisi";
    default:
      return "Selesai";
  }
}
