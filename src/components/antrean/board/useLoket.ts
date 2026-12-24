import { useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { namaPasien, nomorDiLoket } from "@/lib/antrean/papan/papan";
import { sesiLoket } from "@/lib/api/antrean/sesiLoket";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { SaringJenisPasien } from "@/lib/schemas/antrean/sesiLoket";
import { toast } from "@/lib/ui/toastStore";

export interface DepsLoket {
  terima: (antrean: AntreanDTO) => void;
  muat: (cara: "penuh" | "perubahan") => Promise<void>;
}

export function useLoket(layanan: LayananLoket, { terima, muat }: DepsLoket) {
  const [sibuk, setSibuk] = useState<string | null>(null);
  const berjalan = useRef(false);
  const klien = sesiLoket[layanan];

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

  function terpanggil(a: AntreanDTO, membantu: string | null = null) {
    terima(a);
    const nomor = nomorDiLoket(a, layanan);
    const ulang = a.panggilanKe > 1;
    toast.success(
      ulang ? `Memanggil ulang ${nomor}` : `Memanggil ${nomor}`,
      [namaPasien(a), ulang && `panggilan ke-${a.panggilanKe}`, membantu && `dari antrean ${membantu}`]
        .filter(Boolean)
        .join(", "),
    );
  }

  return {
    sibuk,
    jalankan,
    terpanggil,
    berikutnya: (sesiId: string) =>
      jalankan("berikutnya", "Belum bisa memanggil", async () => {
        const { antrean, membantuLoket } = await klien.panggilBerikutnya(sesiId);
        terpanggil(antrean, membantuLoket);
      }),
    buka: (loketId: string, jenisPasien: SaringJenisPasien) =>
      jalankan("buka", "Loket belum bisa dibuka", async () => {
        await klien.buka({ loketId, jenisPasien });
        await muat("penuh");
      }),
    tutup: (sesiId: string) =>
      jalankan("tutup", "Loket belum bisa ditutup", async () => {
        await klien.tutup(sesiId);
        await muat("perubahan");
      }),
  };
}

export type Loket = ReturnType<typeof useLoket>;
