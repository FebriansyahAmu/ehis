import { menungguRanap } from "@/lib/kunjungan/menungguRanap";

export interface KunjunganDinilai {
  unit: string;
  status: string;
  disposisi: string | null;
}

const DITERIMA: readonly string[] = ["InService", "Completed"];

const menungguBangsal = (kunjungan: KunjunganDinilai, statusRanap: string | null): boolean =>
  menungguRanap(kunjungan) && !(statusRanap && DITERIMA.includes(statusRanap));

export const masihDirawat = (kunjungan: KunjunganDinilai, statusRanap: string | null): boolean =>
  kunjungan.status === "InService" || menungguBangsal(kunjungan, statusRanap);
