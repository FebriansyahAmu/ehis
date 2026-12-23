import { useLoket, type DepsLoket } from "@/components/antrean/board/useLoket";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { panggilPasienFarmasi } from "@/lib/api/antrean/sesiLoket";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";

export function useAksiFarmasi(deps: DepsLoket) {
  const loket = useLoket("Farmasi", deps);
  return {
    ...loket,
    panggil: (a: AntreanDTO) =>
      loket.jalankan(`panggil:${a.id}`, `${nomorTampil(a)} belum bisa dipanggil`, async () =>
        loket.terpanggil(await panggilPasienFarmasi(a.id, { expectedVersion: a.version })),
      ),
  };
}
