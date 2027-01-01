import type { AreaRawat } from "@/lib/kunjungan/areaRawat";

export interface AksesDitolak {
  kunjunganId: string;
  area: AreaRawat;
  bisaDarurat: boolean;
}

export interface RincianPenolakan {
  aksesDitolak: AksesDitolak;
}

export function bacaPenolakan(rincian: unknown): AksesDitolak | null {
  if (typeof rincian !== "object" || rincian === null || !("aksesDitolak" in rincian)) return null;
  return (rincian as RincianPenolakan).aksesDitolak;
}
