import { useCallback, useOptimistic, useRef, useTransition } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { ApiError } from "@/lib/api/client";
import type { Muatan } from "./useMuat";

const BENTROK = "Data ini baru diubah pengguna lain. Periksa isi terbarunya, lalu ulangi.";

export const pesanKirim = (e: unknown) =>
  e instanceof ApiError && e.code === "CONFLICT_VERSION" ? BENTROK : pesanGalat(e);

type Ubah<T> = (lama: T) => T;
type Aksi<T> = (kini: T) => Promise<unknown>;

export type Kirim<T> = (aksi: Aksi<T>, tampilan?: Ubah<T>) => Promise<string | null>;

async function jalankan<T>(aksi: Aksi<T>, kini: T | null): Promise<string | null> {
  if (kini === null) return "Data belum selesai dimuat";
  try {
    await aksi(kini);
    return null;
  } catch (e) {
    return pesanKirim(e);
  }
}

export function useKirim<T>({ data, terkini, muat }: Muatan<T>) {
  const [tampil, ubahTampil] = useOptimistic(data, (lama: T | null, ubah: Ubah<T>) =>
    lama === null ? null : ubah(lama),
  );
  const [sibuk, mulai] = useTransition();
  const giliran = useRef<Promise<string | null>>(Promise.resolve(null));

  const kirim = useCallback<Kirim<T>>(
    (aksi, tampilan) => {
      const hasil = giliran.current.then(async () => {
        const galat = await jalankan(aksi, terkini.current);
        await muat();
        return galat;
      });
      giliran.current = hasil;
      mulai(async () => {
        if (tampilan) ubahTampil(tampilan);
        await hasil;
      });
      return hasil;
    },
    [muat, terkini, ubahTampil],
  );

  return { tampil, sibuk, kirim };
}
