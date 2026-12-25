const UMUR_MS = 10 * 60_000;

export interface Ingatan<T> {
  ambil: (kunci: string) => T | null;
  simpan: (kunci: string, nilai: T) => void;
  kosongkan: () => void;
}

export function makeIngatan<T>({ maks, umurMs = UMUR_MS }: { maks: number; umurMs?: number }): Ingatan<T> {
  const isi = new Map<string, { nilai: T; pada: number }>();

  return {
    ambil: (kunci) => {
      const catatan = isi.get(kunci);
      if (!catatan) return null;
      if (Date.now() - catatan.pada <= umurMs) return catatan.nilai;
      isi.delete(kunci);
      return null;
    },
    simpan: (kunci, nilai) => {
      isi.delete(kunci);
      isi.set(kunci, { nilai, pada: Date.now() });
      const [tertua] = isi.keys();
      if (isi.size > maks) isi.delete(tertua);
    },
    kosongkan: () => isi.clear(),
  };
}
