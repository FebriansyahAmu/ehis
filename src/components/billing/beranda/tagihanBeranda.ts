import {
  getRingkasanTagihan, type AngkaTagihan, type BillingKunjunganRowDTO, type RingkasanTagihanDTO,
} from "@/lib/api/billing/cariTagihan";

export const PER_KARTU = 8;

export interface TagihanBeranda {
  hariIni: RingkasanTagihanDTO;
  umum: RingkasanTagihanDTO;
  penjamin: RingkasanTagihanDTO;
}

export type SaringSiap = "semua" | "umum" | "penjamin";

export interface SiapDibayar {
  angka: AngkaTagihan;
  terpotong: boolean;
  baris: BillingKunjunganRowDTO[];
}

export async function muatTagihanBeranda(tanggal: string, signal: AbortSignal): Promise<TagihanBeranda> {
  const belumLunas = { status: "belum-lunas", terbesar: PER_KARTU } as const;
  const [hariIni, umum, penjamin] = await Promise.all([
    getRingkasanTagihan({ dari: tanggal, sampai: tanggal }, signal),
    getRingkasanTagihan({ ...belumLunas, penjamin: "umum" }, signal),
    getRingkasanTagihan({ ...belumLunas, penjamin: "penjamin" }, signal),
  ]);
  return { hariIni, umum, penjamin };
}

const dariRingkasan = ({ semua, terpotong, terbesar }: RingkasanTagihanDTO): SiapDibayar => ({
  angka: semua, terpotong, baris: terbesar,
});

function gabung(a: SiapDibayar, b: SiapDibayar): SiapDibayar {
  return {
    angka: { jumlah: a.angka.jumlah + b.angka.jumlah, total: a.angka.total + b.angka.total, sisa: a.angka.sisa + b.angka.sisa },
    terpotong: a.terpotong || b.terpotong,
    baris: [...a.baris, ...b.baris].toSorted((x, y) => y.sisa - x.sisa).slice(0, PER_KARTU),
  };
}

export function siapDibayar(tagihan: TagihanBeranda): Record<SaringSiap, SiapDibayar> {
  const umum = dariRingkasan(tagihan.umum);
  const penjamin = dariRingkasan(tagihan.penjamin);
  return { semua: gabung(umum, penjamin), umum, penjamin };
}
