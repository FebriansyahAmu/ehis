export interface IsianBerdasar<T> {
  dasar: T;
  isian: T;
}

export type KelompokMedan<T> = readonly (readonly (keyof T)[])[];

export const pertahankanIsian = <T>({ isian }: IsianBerdasar<T>): T => isian;

export function isiMedan<K extends string>(rekaman: Partial<Record<K, string>>, kunci: K, nilai: string): Partial<Record<K, string>> {
  const semua = { ...rekaman, [kunci]: nilai };
  if (!nilai) delete semua[kunci];
  return semua;
}

const objek = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function samaIsi(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!objek(a) || !objek(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => samaIsi(a[k], b[k]));
}

export function pasangPerubahan<T extends object>(
  { dasar, isian }: IsianBerdasar<T>,
  terbaru: T,
  kelompok: KelompokMedan<T> = [],
): T {
  const medan = Object.keys({ ...dasar, ...isian }) as (keyof T)[];
  const berubah = medan.filter((m) => !samaIsi(dasar[m], isian[m]));
  const ikut = kelompok.filter((k) => k.some((m) => berubah.includes(m))).flat();
  return { ...terbaru, ...Object.fromEntries([...berubah, ...ikut].map((m) => [m, isian[m]])) };
}
