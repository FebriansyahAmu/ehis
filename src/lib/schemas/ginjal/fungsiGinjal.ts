import type { FungsiGinjal } from "@/lib/ginjal/fungsiGinjal";

export interface UkuranTubuhDTO {
  berat: { kg: number; pada: string } | null;
  tinggi: { cm: number; pada: string } | null;
}

export interface FungsiGinjalPasienDTO extends UkuranTubuhDTO {
  ginjal: FungsiGinjal | null;
}
