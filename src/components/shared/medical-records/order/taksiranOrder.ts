import type { BarisOrder } from "./isianOrder";

export interface BarangKatalog {
  id?: string;
  harga?: number | null;
}

export interface TaksiranOrder<B> {
  harga: (baris: B) => number | null;
  total: number;
  belumBertarif: number;
}

export function taksirOrder<B extends BarisOrder & { jumlah?: number }>(
  items: readonly B[],
  katalog: readonly BarangKatalog[],
  idKatalog: (baris: B) => string | undefined,
): TaksiranOrder<B> {
  const daftar = new Map(katalog.map((b) => [b.id, b.harga ?? null]));
  const harga = (baris: B) => daftar.get(idKatalog(baris)) ?? null;
  return {
    harga,
    total: items.reduce((jumlah, b) => jumlah + (harga(b) ?? 0) * (b.jumlah ?? 1), 0),
    belumBertarif: katalog.length === 0 ? 0 : items.filter((b) => harga(b) === null).length,
  };
}
