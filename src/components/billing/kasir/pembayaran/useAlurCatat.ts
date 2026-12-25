import { useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import type { PaymentInput } from "@/lib/api/billing/invoice";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { catatPembayaran, type PembayaranTercatat, type PengajuanBayar } from "./catatPembayaran";

type TahapCatat = "mengisi" | "ditanya" | "menyimpan" | "belumPasti";

export interface AlurCatat {
  tahap: TahapCatat;
  kiriman: PaymentInput | null;
  tanya: (kiriman: PaymentInput) => void;
  setuju: () => Promise<void>;
  batal: () => void;
}

const ditolakServer = (e: unknown): boolean => e instanceof ApiError && e.status >= 400 && e.status < 500;

export function useAlurCatat({
  kunjunganId, sudahDibayar, sebutan, onTercatat, onGagal,
}: {
  kunjunganId: string;
  sudahDibayar: number;
  sebutan: string;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}): AlurCatat {
  const [tahap, setTahap] = useState<TahapCatat>("mengisi");
  const [pengajuan, setPengajuan] = useState<PengajuanBayar | null>(null);

  function tanya(kiriman: PaymentInput) {
    setPengajuan({ kiriman, sudahDibayar });
    setTahap("ditanya");
  }

  function gagal(e: unknown): null {
    if (ditolakServer(e)) {
      setTahap("mengisi");
      toast.error(`${sebutan} tidak tercatat`, pesanGalat(e));
      onGagal();
    } else {
      setTahap("belumPasti");
    }
    return null;
  }

  async function setuju(): Promise<void> {
    if (!pengajuan) return;
    setTahap("menyimpan");
    const hasil = await catatPembayaran(kunjunganId, pengajuan).catch(gagal);
    if (!hasil) return;
    setTahap("mengisi");
    toast.success(`${sebutan} tercatat`, hasil.kwitansi ? `Kwitansi ${hasil.kwitansi.payment.noKwitansi}` : undefined);
    onTercatat(hasil);
  }

  function batal() {
    setTahap("mengisi");
    if (tahap === "belumPasti") onGagal();
  }

  return { tahap, kiriman: pengajuan?.kiriman ?? null, tanya, setuju, batal };
}
