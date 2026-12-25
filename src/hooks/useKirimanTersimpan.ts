import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import { toast } from "@/lib/ui/toastStore";
import { useKirimanMasuk } from "./useKirimanMasuk";

export const kabariTersimpan = (nama: string) =>
  toast.success(`${nama} sudah tersimpan`, "Jawaban server sempat terputus, tetapi datanya sudah masuk");

export const kabariBelumIkut = (nama: string) =>
  toast.warning(`${nama} sudah tersimpan`, "Perubahan yang Anda buat sesudahnya belum ikut tersimpan");

export function useKirimanTersimpan(
  { draf, subjek, nama, sesudah }: { draf: AcuanDraf; subjek: string; nama: string; sesudah?: () => void },
  sudahTersimpan: (idPermintaan: string) => boolean,
) {
  useKirimanMasuk(draf.kunci(subjek), sudahTersimpan, (dikirimPada) => {
    const isian = draf.baca(subjek);
    if (isian && isian.pada > dikirimPada) {
      kabariBelumIkut(nama);
      return;
    }
    draf.buang(subjek);
    kabariTersimpan(nama);
    sesudah?.();
  });
}
