import { useState } from "react";
import type { DaftarAntrean } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";

interface Isi {
  id: string;
  terbuka: boolean;
  urutan: number;
}

export function useDialogAntrean(daftar: DaftarAntrean) {
  const [isi, setIsi] = useState<Isi | null>(null);
  return {
    antrean: isi ? (daftar.get(isi.id) ?? null) : null,
    terbuka: isi?.terbuka ?? false,
    urutan: isi?.urutan ?? 0,
    buka: ({ id }: AntreanDTO) => setIsi((lama) => ({ id, terbuka: true, urutan: (lama?.urutan ?? 0) + 1 })),
    tutup: () => setIsi((lama) => lama && { ...lama, terbuka: false }),
  };
}
