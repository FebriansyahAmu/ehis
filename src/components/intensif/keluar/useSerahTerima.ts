import { useState } from "react";
import { lokasiLabel } from "@/components/shared/medical-records/mutasi/mutasiUi";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { galatMedan } from "@/lib/api/galatMedan";
import { selesaikanMutasi } from "@/lib/api/mutasi";
import { toast } from "@/lib/ui/toastStore";

interface Opsi {
  uid: string;
  kunjunganId: string;
  perluAlasanMalam: boolean;
  onPindah: () => Promise<void>;
  onMuatUlang: () => Promise<void>;
}

export function useSerahTerima({ uid, kunjunganId, perluAlasanMalam, onPindah, onMuatUlang }: Opsi) {
  const [alasanMalam, setAlasanMalam] = useState("");
  const [dimintaServer, setDimintaServer] = useState(false);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);
  const malam = perluAlasanMalam || dimintaServer;
  const alasan = malam ? alasanMalam.trim() : "";

  function serahkan(mutasiId: string): void {
    void kirim(malam && !alasan ? { alasanMalam: "Tulis alasannya" } : {}, async () => {
      const { ke } = await selesaikanMutasi(kunjunganId, mutasiId, { alasanMalam: alasan || undefined });
      toast.success("Pasien sudah pindah", `Sekarang di ${lokasiLabel(ke)}`);
      await onPindah();
    }, (e) => {
      if (galatMedan(e).alasanMalam) setDimintaServer(true);
      else void onMuatUlang();
    });
  }

  return {
    malam,
    alasanMalam,
    galat,
    pesan,
    memproses,
    serahkan,
    ubahAlasan: (nilai: string) => {
      setAlasanMalam(nilai);
      lupakanGalat({ alasanMalam: null });
    },
  };
}

export type SerahTerima = ReturnType<typeof useSerahTerima>;
