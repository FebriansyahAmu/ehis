import { useMemo } from "react";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { useKataCari } from "@/hooks/useKataCari";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { listUsers, type StatusAkun, type UserListItemDTO } from "@/lib/api/users";
import type { DaftarHalaman, SumberHalaman } from "@/lib/daftar/halaman";
import { makeIngatan } from "@/lib/ingatan/ingatan";

export const SEMUA = "semua";
export const BATAS_KATA = { min: 2, maks: 120 };

const KUNCI = "akun";
const PER_HALAMAN = 25;

export interface SaringanAkun {
  status: StatusAkun | typeof SEMUA;
  peran: string;
  unit: string;
}

interface LayarAkun extends SaringanAkun {
  kata: string;
}

const LAYAR_AWAL: LayarAkun = { kata: "", status: SEMUA, peran: SEMUA, unit: SEMUA };

const ingatanLayar = makeIngatan<LayarAkun>({ maks: 1 });
const ingatanDaftar = makeIngatan<DaftarHalaman<UserListItemDTO>>({ maks: 1 });

const bukanSemua = <T extends string>(nilai: T | typeof SEMUA): T | undefined => (nilai === SEMUA ? undefined : (nilai as T));

export function useDaftarAkun() {
  const [{ kata, status, peran, unit }, setLayar] = useNilaiIngat(ingatanLayar, KUNCI, LAYAR_AWAL);
  const { q, cariSekarang, kurang } = useKataCari(kata, BATAS_KATA);

  const sumber = useMemo<SumberHalaman<UserListItemDTO>>(() => {
    const saringan = { q: q || undefined, status: bukanSemua(status), peran: bukanSemua(peran), unit: bukanSemua(unit) };
    return {
      kunci: JSON.stringify(saringan),
      sebutan: "akun",
      perHalaman: PER_HALAMAN,
      ambil: (halaman, signal) => listUsers({ ...saringan, ...halaman }, signal),
      idDari: ({ id }) => id,
    };
  }, [q, status, peran, unit]);

  return {
    ...useDaftarHalaman(ingatanDaftar, KUNCI, sumber),
    q,
    kata,
    kurang,
    cariSekarang,
    ubahKata: (baru: string) => setLayar((lama) => ({ ...lama, kata: baru })),
    saringan: { status, peran, unit },
    jumlahSaringan: [status, peran, unit].filter((nilai) => nilai !== SEMUA).length,
    saring: (patch: Partial<SaringanAkun>) => setLayar((lama) => ({ ...lama, ...patch })),
    hapusSaringan: () => setLayar(LAYAR_AWAL),
  };
}

export type DaftarAkunDimuat = ReturnType<typeof useDaftarAkun>;
