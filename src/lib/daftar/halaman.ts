const MAKS_SEKALI = 50;

export interface Halaman<T> {
  items: T[];
  cursor: string | null;
}

export interface DaftarHalaman<T> extends Halaman<T> {
  kunci: string;
  waktu: number;
  putaran: number;
}

export interface SumberHalaman<T> {
  kunci: string;
  sebutan: string;
  perHalaman: number;
  ambil: (halaman: { limit: number; cursor?: string }, signal?: AbortSignal) => Promise<Halaman<T>>;
  idDari: (item: T) => string;
}

export async function muatDaftar<T>(
  { kunci, perHalaman, ambil }: SumberHalaman<T>,
  lama: DaftarHalaman<T> | null,
  signal: AbortSignal,
): Promise<DaftarHalaman<T>> {
  const sama = lama?.kunci === kunci ? lama : null;
  const target = Math.max(sama?.items.length ?? 0, perHalaman);
  const putaran = sama?.putaran ?? 1;
  const items: T[] = [];
  let cursor: string | null = null;
  let ke = 0;
  do {
    const limit = Math.min(target - items.length, MAKS_SEKALI);
    const halaman = await ambil({ limit, cursor: cursor ?? undefined }, signal);
    items.push(...halaman.items);
    cursor = halaman.cursor;
    ke += 1;
  } while (cursor && items.length < target && ke < putaran);
  return { kunci, items, cursor, waktu: Date.now(), putaran };
}

export async function muatLanjutan<T>(
  { perHalaman, ambil, idDari }: SumberHalaman<T>,
  daftar: DaftarHalaman<T>,
  signal?: AbortSignal,
): Promise<DaftarHalaman<T>> {
  const { items, cursor } = await ambil({ limit: perHalaman, cursor: daftar.cursor ?? undefined }, signal);
  const ada = new Set(daftar.items.map(idDari));
  return {
    ...daftar,
    items: [...daftar.items, ...items.filter((item) => !ada.has(idDari(item)))],
    cursor,
    putaran: daftar.putaran + 1,
  };
}
