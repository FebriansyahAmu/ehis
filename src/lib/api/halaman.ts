export interface Halaman<T> {
  items: T[];
  cursor: string | null;
}

export interface PilihHalaman {
  cursor?: string;
  limit?: number;
}

interface BatasHalaman {
  limit: number;
  maks?: number;
}

export async function kumpulkanHalaman<H extends Halaman<unknown>>(
  ambil: (pilih: PilihHalaman) => Promise<H>,
  { limit, maks = Infinity }: BatasHalaman,
): Promise<H> {
  let halaman = await ambil({ limit });
  const items = [...halaman.items];
  for (let ke = 1; halaman.cursor && ke < maks; ke += 1) {
    halaman = await ambil({ limit, cursor: halaman.cursor });
    items.push(...halaman.items);
  }
  return { ...halaman, items };
}
