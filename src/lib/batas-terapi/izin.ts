export interface KunjunganDinilai {
  unit: string;
  status: string;
  disposisi: string | null;
}

const DITERIMA: readonly string[] = ["InService", "Completed"];

const menungguBangsal = ({ unit, status, disposisi }: KunjunganDinilai, statusRanap: string | null): boolean =>
  unit === "IGD" && status === "Completed" && disposisi === "Rawat_Inap" && !(statusRanap && DITERIMA.includes(statusRanap));

export const masihDirawat = (kunjungan: KunjunganDinilai, statusRanap: string | null): boolean =>
  kunjungan.status === "InService" || menungguBangsal(kunjungan, statusRanap);
