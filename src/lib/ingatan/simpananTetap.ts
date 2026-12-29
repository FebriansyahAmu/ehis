export interface Muatan<T> {
  data: T | null;
  galat: unknown;
}

export type PetaMuatan<T> = Readonly<Record<string, Muatan<T>>>;

export interface SimpananTetap<T> {
  baca: () => PetaMuatan<T>;
  langganan: (saatBerubah: () => void) => () => void;
  lengkapi: (kunci: readonly string[]) => void;
}

export function makeSimpananTetap<T>(ambil: (kunci: string) => Promise<T>): SimpananTetap<T> {
  let peta: PetaMuatan<T> = {};
  const berjalan = new Set<string>();
  const pendengar = new Set<() => void>();

  function pasang(kunci: string, muatan: Muatan<T>) {
    peta = { ...peta, [kunci]: muatan };
    pendengar.forEach((kabari) => kabari());
  }

  async function muat(kunci: string) {
    berjalan.add(kunci);
    if (peta[kunci]) pasang(kunci, { data: null, galat: null });
    try {
      pasang(kunci, { data: await ambil(kunci), galat: null });
    } catch (galat) {
      pasang(kunci, { data: null, galat });
    } finally {
      berjalan.delete(kunci);
    }
  }

  return {
    baca: () => peta,
    langganan: (saatBerubah) => {
      pendengar.add(saatBerubah);
      return () => pendengar.delete(saatBerubah);
    },
    lengkapi: (kunci) => {
      for (const k of kunci) if (!peta[k]?.data && !berjalan.has(k)) void muat(k);
    },
  };
}
