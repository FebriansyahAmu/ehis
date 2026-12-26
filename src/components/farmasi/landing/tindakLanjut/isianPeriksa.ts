import type { KondisiObat, PengembalianItemDTO, PeriksaPengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";

export interface HitunganObat {
  jumlah: string;
  kondisi: KondisiObat;
}

export type IsianPeriksa = Record<string, HitunganObat>;

export const periksaAwal = (items: readonly PengembalianItemDTO[]): IsianPeriksa =>
  Object.fromEntries(items.map((i) => [i.id, { jumlah: String(i.jumlah), kondisi: i.kondisi as KondisiObat }]));

export const galatHitungan = ({ jumlah, satuan }: PengembalianItemDTO, { jumlah: isi }: HitunganObat): string | null =>
  isi !== "" && Number(isi) <= jumlah ? null : `Isi 0 sampai ${jumlah} ${satuan}`;

export function akibatHitungan({ satuan }: PengembalianItemDTO, { jumlah, kondisi }: HitunganObat): string {
  const n = Number(jumlah);
  if (n === 0) return "Tidak ada yang diterima, tagihan tetap";
  return kondisi === "Baik"
    ? `${n} ${satuan} masuk stok depo dan tagihan berkurang`
    : `${n} ${satuan} dipisahkan untuk dimusnahkan, tidak masuk stok, tagihan tetap`;
}

export const susunPeriksa = (isian: IsianPeriksa, buktiSaksi: string | undefined): PeriksaPengembalianInput => ({
  items: Object.entries(isian).map(([id, { jumlah, kondisi }]) => ({ id, jumlah: Number(jumlah), kondisi })),
  buktiSaksi,
});
