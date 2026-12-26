import type { BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import type { RingkasanTagihanDTO } from "@/lib/schemas/billing/projection";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { sumberTagihan, type DaftarTagihan } from "../tagihan/sumberTagihan";

export const PER_DAFTAR = 12;

export const INGATAN_TERBESAR = makeIngatan<RingkasanTagihanDTO>({ maks: 1 });
export const INGATAN_LEBIH = makeIngatan<RingkasanTagihanDTO>({ maks: 1 });
export const INGATAN_HASIL_CARI = makeIngatan<DaftarTagihan>({ maks: 1 });
export const INGATAN_MENUNGGU = makeIngatan<DaftarTagihan>({ maks: 1 });

export function lupakanDaftarKasir(): void {
  [INGATAN_TERBESAR, INGATAN_LEBIH, INGATAN_HASIL_CARI, INGATAN_MENUNGGU].forEach((ingatan) => ingatan.kosongkan());
}

export const sumberBelumLunas = (q: string) =>
  sumberTagihan(q, () => ({ q, status: "belum-lunas" }), { perHalaman: PER_DAFTAR });

export const sumberMenunggu = (q: string) =>
  sumberTagihan(q, () => ({ q: q || undefined, status: "menunggu-deposit" }), { sebutan: "pasien", perHalaman: PER_DAFTAR });

export const idKunjungan = ({ kunjunganId }: BillingKunjunganRowDTO): string => kunjunganId;
