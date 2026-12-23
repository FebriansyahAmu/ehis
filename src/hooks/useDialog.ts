import { useState } from "react";

export function useDialog<T>() {
  const [dialog, setDialog] = useState<{ isi: T | null; buka: boolean; ke: number }>({ isi: null, buka: false, ke: 0 });
  return {
    ...dialog,
    tampilkan: (isi: T) => setDialog(({ ke }) => ({ isi, buka: true, ke: ke + 1 })),
    setBuka: (buka: boolean) => setDialog((lama) => ({ ...lama, buka })),
  };
}
