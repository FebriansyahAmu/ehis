export const terbaru = <T extends { id: string }>(daftar: readonly T[], lama: T): T =>
  daftar.find((x) => x.id === lama.id) ?? lama;

export const gantiSatu = <T extends { id: string }>(daftar: readonly T[], id: string, ubahan: Partial<T>): T[] =>
  daftar.map((x) => (x.id === id ? { ...x, ...ubahan } : x));

export function setAnggota<T>(daftar: readonly T[], anggota: T, ada: boolean): T[] {
  const lain = daftar.filter((x) => x !== anggota);
  return ada ? [...lain, anggota] : lain;
}
