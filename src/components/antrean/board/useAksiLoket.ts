import { useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { namaPasien } from "@/lib/antrean/papan/papan";
import { batalkanAntrean, tautkanPasien, ubahStatusAntrean } from "@/lib/api/antrean/antrean";
import { bukaLoket, panggilBerikutnya, tutupLoket } from "@/lib/api/antrean/sesiLoket";
import type { AksiManual, AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { SaringJenisPasien } from "@/lib/schemas/antrean/sesiLoket";
import { toast } from "@/lib/ui/toastStore";

interface Deps {
  terima: (antrean: AntreanDTO) => void;
  muat: (cara: "penuh" | "perubahan") => Promise<void>;
}

const umumkanPanggilan = (a: AntreanDTO, membantu: string | null = null) =>
  toast.success(
    a.panggilanKe > 1 ? `Memanggil ulang ${a.nomor}` : `Memanggil ${a.nomor}`,
    [namaPasien(a), a.panggilanKe > 1 && `panggilan ke-${a.panggilanKe}`, membantu && `dari antrean ${membantu}`]
      .filter(Boolean)
      .join(", "),
  );

export function useAksiLoket({ terima, muat }: Deps) {
  const [sibuk, setSibuk] = useState<string | null>(null);
  const berjalan = useRef(false);

  async function jalankan<T>(kunci: string, judulGagal: string, kerja: () => Promise<T>): Promise<T | null> {
    if (berjalan.current) return null;
    berjalan.current = true;
    setSibuk(kunci);
    try {
      return await kerja();
    } catch (e) {
      toast.error(judulGagal, pesanGalat(e));
      void muat("perubahan");
      return null;
    } finally {
      berjalan.current = false;
      setSibuk(null);
    }
  }

  async function ubah(a: AntreanDTO, aksi: AksiManual): Promise<AntreanDTO> {
    const hasil = await ubahStatusAntrean(a.id, { aksi, expectedVersion: a.version });
    terima(hasil);
    return hasil;
  }

  return {
    sibuk,
    berikutnya: (sesiId: string) =>
      jalankan("berikutnya", "Belum bisa memanggil", async () => {
        const { antrean, membantuLoket } = await panggilBerikutnya(sesiId);
        terima(antrean);
        umumkanPanggilan(antrean, membantuLoket);
      }),
    panggil: (a: AntreanDTO) =>
      jalankan(`panggil:${a.id}`, `${a.nomor} belum bisa dipanggil`, async () => umumkanPanggilan(await ubah(a, "panggil"))),
    layani: (a: AntreanDTO) =>
      jalankan(`layani:${a.id}`, `${a.nomor} belum bisa dilayani`, () => ubah(a, "layani")),
    tautkan: (a: AntreanDTO, noRm: string) =>
      jalankan(`tautkan:${a.id}`, `Pasien belum tercatat di antrean ${a.nomor}`, async () =>
        terima(await tautkanPasien(a.id, { noRm, expectedVersion: a.version })),
      ),
    tidakHadir: (a: AntreanDTO) =>
      jalankan(`batal:${a.id}`, `${a.nomor} belum bisa ditandai tidak hadir`, async () => {
        const hasil = await ubah(a, "tidakHadir");
        toast.success(`${a.nomor} ditandai tidak hadir`);
        return hasil;
      }),
    batalkan: (a: AntreanDTO, alasan: string) =>
      jalankan(`batal:${a.id}`, `${a.nomor} belum bisa dibatalkan`, async () => {
        const hasil = await batalkanAntrean(a.id, { alasan, expectedVersion: a.version });
        terima(hasil);
        toast.success(`${a.nomor} dibatalkan`);
        return hasil;
      }),
    buka: (loketId: string, jenisPasien: SaringJenisPasien) =>
      jalankan("buka", "Loket belum bisa dibuka", async () => {
        await bukaLoket({ loketId, jenisPasien });
        await muat("penuh");
      }),
    tutup: (sesiId: string) =>
      jalankan("tutup", "Loket belum bisa ditutup", async () => {
        await tutupLoket(sesiId);
        await muat("perubahan");
      }),
  };
}

export type AksiLoket = ReturnType<typeof useAksiLoket>;
