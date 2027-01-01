export type IzinUbah = "Semua" | "Cabut" | "Tidak";

export interface KunjunganDinilai {
  unit: string;
  status: string;
  disposisi: string | null;
}

const DITERIMA: readonly string[] = ["InService", "Completed"];

const menungguBangsal = ({ unit, status, disposisi }: KunjunganDinilai, statusRanap: string | null): boolean =>
  unit === "IGD" && status === "Completed" && disposisi === "Rawat_Inap" && !(statusRanap && DITERIMA.includes(statusRanap));

export function izinUbah(kunjungan: KunjunganDinilai, statusRanap: string | null): IzinUbah {
  if (kunjungan.status === "InService") return "Semua";
  return menungguBangsal(kunjungan, statusRanap) ? "Cabut" : "Tidak";
}
