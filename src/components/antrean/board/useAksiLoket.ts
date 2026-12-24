import { arahSesudahHadir } from "@/lib/antrean/papan/papan";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { batalkanAntrean, tautkanPasien, ubahStatusAntrean } from "@/lib/api/antrean/antrean";
import type { AksiManual, AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import { useLoket, type DepsLoket } from "./useLoket";

const kirimStatus = (a: AntreanDTO, aksi: AksiManual) =>
  ubahStatusAntrean(a.id, { aksi, expectedVersion: a.version });

export function useAksiLoket(deps: DepsLoket) {
  const loket = useLoket("Admisi", deps);
  const { jalankan, terpanggil } = loket;

  function simpan(hasil: AntreanDTO): AntreanDTO {
    deps.terima(hasil);
    return hasil;
  }

  return {
    ...loket,
    hadir: (a: AntreanDTO) =>
      jalankan(`hadir:${a.id}`, `${nomorTampil(a)} belum bisa ditandai hadir`, async () => {
        const hasil = simpan(await kirimStatus(a, "hadir"));
        toast.success("Pasien hadir", arahSesudahHadir(hasil));
        return hasil;
      }),
    panggil: (a: AntreanDTO) =>
      jalankan(`panggil:${a.id}`, `${a.nomor} belum bisa dipanggil`, async () =>
        terpanggil(await kirimStatus(a, "panggil")),
      ),
    layani: (a: AntreanDTO) =>
      jalankan(`layani:${a.id}`, `${a.nomor} belum bisa dilayani`, async () => simpan(await kirimStatus(a, "layani"))),
    tautkan: (a: AntreanDTO, noRm: string) =>
      jalankan(`tautkan:${a.id}`, `Pasien belum tercatat di antrean ${a.nomor}`, async () =>
        simpan(await tautkanPasien(a.id, { noRm, expectedVersion: a.version })),
      ),
    tidakHadir: (a: AntreanDTO) =>
      jalankan(`batal:${a.id}`, `${nomorTampil(a)} belum bisa ditandai tidak hadir`, async () => {
        const hasil = simpan(await kirimStatus(a, "tidakHadir"));
        toast.success(`${nomorTampil(a)} ditandai tidak hadir`, a.kunjunganId ? "Kunjungannya ikut dibatalkan" : undefined);
        return hasil;
      }),
    batalkan: (a: AntreanDTO, alasan: string) =>
      jalankan(`batal:${a.id}`, `${nomorTampil(a)} belum bisa dibatalkan`, async () => {
        const hasil = simpan(await batalkanAntrean(a.id, { alasan, expectedVersion: a.version }));
        toast.success(`${nomorTampil(a)} dibatalkan`);
        return hasil;
      }),
  };
}
