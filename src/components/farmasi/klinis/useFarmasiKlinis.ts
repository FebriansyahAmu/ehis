import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import {
  buatCatatanKlinis, getFarmasiKlinis, hapusCatatanKlinis, hapusLanjutanKlinis, lanjutkanCatatanKlinis,
} from "@/lib/api/farmasi/klinis";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import type { CatatanKlinisBody, CatatanKlinisDTO, FarmasiKlinisDTO, LanjutanKlinisBody } from "@/lib/schemas/farmasi/klinis";

const pasangCatatan = (lama: readonly CatatanKlinisDTO[], baru: CatatanKlinisDTO): CatatanKlinisDTO[] =>
  lama.some((c) => c.id === baru.id) ? lama.map((c) => (c.id === baru.id ? baru : c)) : [baru, ...lama];

export function useFarmasiKlinis(resepId: string) {
  const ambil = useCallback((signal: AbortSignal) => getFarmasiKlinis(resepId, signal), [resepId]);
  const { data, terkini, galat, muat, ganti } = useMuat(ambil);

  function pasang(ubah: (catatan: FarmasiKlinisDTO["catatan"]) => CatatanKlinisDTO[]) {
    const lama = terkini.current;
    if (lama && ganti({ ...lama, catatan: ubah(lama.catatan) })) void muat();
  }

  const kunjunganId = data?.kunjunganId ?? "";

  async function buat(isi: CatatanKlinisBody): Promise<void> {
    const baru = await kirimSekali(`farmasi-klinis:${resepId}:${isi.jenis}`, isi, (input, id) => buatCatatanKlinis(resepId, kunjunganId, input, id));
    pasang((lama) => pasangCatatan(lama, baru));
  }

  async function lanjutkan(catatanId: string, isi: LanjutanKlinisBody): Promise<void> {
    const baru = await kirimSekali(`farmasi-klinis:${catatanId}:${isi.jenis}`, isi, (input, id) => lanjutkanCatatanKlinis(resepId, kunjunganId, catatanId, input, id));
    pasang((lama) => pasangCatatan(lama, baru));
  }

  async function hapus(catatanId: string, alasan: string): Promise<void> {
    await hapusCatatanKlinis(resepId, kunjunganId, catatanId, alasan);
    pasang((lama) => lama.filter((c) => c.id !== catatanId));
  }

  async function hapusLanjutan(catatanId: string, lanjutanId: string, alasan: string): Promise<void> {
    const baru = await hapusLanjutanKlinis(resepId, catatanId, lanjutanId, alasan);
    pasang((lama) => pasangCatatan(lama, baru));
  }

  return { data, galat, muat, buat, lanjutkan, hapus, hapusLanjutan };
}
