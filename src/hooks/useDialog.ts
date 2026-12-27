import { useState } from "react";

export function useDialog<T>() {
  const [dialog, setDialog] = useState<{ isi: T | null; buka: boolean; ke: number }>({ isi: null, buka: false, ke: 0 });
  return {
    ...dialog,
    tampilkan: (isi: T) => setDialog(({ ke }) => ({ isi, buka: true, ke: ke + 1 })),
    perbarui: (ubah: (isi: T) => T) => setDialog((lama) => (lama.isi === null ? lama : { ...lama, isi: ubah(lama.isi) })),
    setBuka: (buka: boolean) => setDialog((lama) => ({ ...lama, buka })),
  };
}
