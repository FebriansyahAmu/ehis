import type { KunjunganListItemDTO } from "@/lib/schemas/kunjungan";
import type { PunyaIzin } from "./izinTransisi";

const SEDANG_DILAYANI = "InService";

export interface BelumSelesai {
  daftar: KunjunganListItemDTO[];
  lebih: boolean;
}

export interface TindakLanjut<T> {
  selesaikan: T[];
  batalkan: T[];
}

export const pilahTindakLanjut = <T extends Pick<KunjunganListItemDTO, "status">>(
  daftar: readonly T[],
): TindakLanjut<T> => ({
  selesaikan: daftar.filter((k) => k.status === SEDANG_DILAYANI),
  batalkan: daftar.filter((k) => k.status !== SEDANG_DILAYANI),
});

export const nomorSepTerbit = ({ sep }: { sep: { noSep: string | null; status: string } | null }): string | null =>
  sep?.status === "Terbit" ? sep.noSep : null;

export function halamanBelumSelesai(punya: PunyaIzin): string | null {
  if (!punya("registration.kunjungan", "read")) return null;
  if (punya("clinical.rj", "read")) return "/ehis-care/rawat-jalan?tab=belum-selesai";
  return punya("registration.loket", "read") ? "/ehis-registration?tab=rj" : null;
}
