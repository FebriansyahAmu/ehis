import { labelKelas, urutanTarifKhusus } from "@/lib/ruangan/jenisRuangan";
import type { BillingChargeDTO, BillingCoverage } from "@/lib/schemas/billing/projection";
import type { HariRawat } from "@/lib/services/segmenRawat";
import { kelasTagihan, kodePenjaminTarif } from "@/lib/services/tarif/kunciTarif";

export type TarifKamarMap = ReadonlyMap<string, number>;

export interface DasarAkomodasi {
  kelasHak: string | null;
  penjaminTipe: string;
}

const kunci = (kelas: string, penjaminKode: string) => `${kelas}:${penjaminKode}`;

export const petaTarifKamar = (baris: readonly { kelas: string; penjaminKode: string; harga: number }[]): TarifKamarMap =>
  new Map(baris.map((b) => [kunci(b.kelas, b.penjaminKode), b.harga]));

export function tarifKamar(tarif: TarifKamarMap, kelas: string, penjaminTipe: string): number | null {
  const penjamin = kodePenjaminTarif(penjaminTipe);
  for (const k of urutanTarifKhusus(kelas)) {
    const harga = tarif.get(kunci(k, penjamin)) ?? tarif.get(kunci(k, "UMUM"));
    if (harga !== undefined) return harga;
  }
  return null;
}

const hariBerkelas = (hari: readonly HariRawat[], kelasHak: string | null) =>
  hari.flatMap(({ tanggal, kelas }) => {
    const tagih = kelasTagihan(kelas, kelasHak);
    return tagih ? [{ tanggal, kelas: tagih }] : [];
  });

export const jumlahAkomodasi = (hari: readonly HariRawat[], tarif: TarifKamarMap, { kelasHak, penjaminTipe }: DasarAkomodasi): number =>
  hariBerkelas(hari, kelasHak).reduce((jumlah, { kelas }) => jumlah + (tarifKamar(tarif, kelas, penjaminTipe) ?? 0), 0);

export function barisAkomodasi(
  kunjunganId: string,
  hari: readonly HariRawat[],
  tarif: TarifKamarMap,
  { kelasHak, penjaminTipe, coverage }: DasarAkomodasi & { coverage: BillingCoverage },
): BillingChargeDTO[] {
  return hariBerkelas(hari, kelasHak).map(({ tanggal, kelas }) => {
    const harga = tarifKamar(tarif, kelas, penjaminTipe);
    return {
      id: `akomodasi-${kunjunganId}-${tanggal}`,
      tanggalISO: `${tanggal}T07:00`,
      nama: `Kamar ${labelKelas(kelas)} — ${tanggal}`,
      sourceModul: "Akomodasi",
      sourceRef: `akomodasi:${kunjunganId}:${tanggal}`,
      kategori: "Akomodasi",
      qty: 1,
      satuan: "hari",
      hargaSatuan: harga ?? 0,
      coverage,
      untariffed: harga === null,
    };
  });
}
