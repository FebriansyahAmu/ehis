import { useLoket, type DepsLoket } from "@/components/antrean/board/useLoket";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { lewatiPasienFarmasi, panggilPasienFarmasi } from "@/lib/api/antrean/sesiLoket";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";

export function useAksiFarmasi(deps: DepsLoket) {
  const loket = useLoket("Farmasi", deps);
  return {
    ...loket,
    panggil: (a: AntreanDTO) =>
      loket.jalankan(`panggil:${a.id}`, `${nomorTampil(a)} belum bisa dipanggil`, async () =>
        loket.terpanggil(await panggilPasienFarmasi(a.id, { expectedVersion: a.version })),
      ),
    lewati: (a: AntreanDTO) =>
      loket.jalankan(`lewati:${a.id}`, `${nomorTampil(a)} belum bisa dilewati`, async () => {
        deps.terima(await lewatiPasienFarmasi(a.id, { expectedVersion: a.version }));
        toast.info(`${nomorTampil(a)} dilewati`, "Nomornya pindah ke urutan paling belakang. Panggil lagi bila pasiennya datang.");
      }),
  };
}
