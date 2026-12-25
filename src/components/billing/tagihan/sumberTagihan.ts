import { cariTagihan, type BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import type { SaringanTagihan } from "@/lib/billing/saringanTagihan";
import type { DaftarHalaman, SumberHalaman } from "@/lib/daftar/halaman";

export const PER_HALAMAN = 25;

export type DaftarTagihan = DaftarHalaman<BillingKunjunganRowDTO>;

export function sumberTagihan(
  kunci: string,
  saringan: () => SaringanTagihan,
  { sebutan = "tagihan", perHalaman = PER_HALAMAN }: { sebutan?: string; perHalaman?: number } = {},
): SumberHalaman<BillingKunjunganRowDTO> {
  return {
    kunci,
    sebutan,
    perHalaman,
    ambil: (halaman, signal) => cariTagihan({ ...saringan(), ...halaman }, signal),
    idDari: ({ kunjunganId }) => kunjunganId,
  };
}
