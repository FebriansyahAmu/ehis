import { useEffect } from "react";
import { lupakanPermintaan, permintaanTertunda } from "@/lib/draf/kirimSekali";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import { toast } from "@/lib/ui/toastStore";

export function useKirimanTersimpan(
  { draf, subjek, nama }: { draf: AcuanDraf; subjek: string; nama: string },
  sudahTersimpan: (idPermintaan: string) => boolean,
) {
  const kunci = draf.kunci(subjek);
  useEffect(() => {
    const kiriman = permintaanTertunda(kunci);
    if (!kiriman || !sudahTersimpan(kiriman.id)) return;
    lupakanPermintaan(kunci);
    const isian = draf.baca(subjek);
    if (isian && isian.pada > kiriman.pada) {
      toast.warning(`${nama} sudah tersimpan`, "Perubahan yang Anda buat sesudahnya belum ikut tersimpan");
      return;
    }
    draf.buang(subjek);
    toast.success(`${nama} sudah tersimpan`, "Jawaban server sempat terputus, tetapi datanya sudah masuk");
  });
}
