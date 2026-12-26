import { useMuat } from "@/hooks/useMuat";
import { listLokasiFarmasi, type LokasiFarmasi } from "@/lib/api/master/lokasiFarmasi";
import { depoTujuan } from "@/lib/resep/depoTujuan";
import { toast } from "@/lib/ui/toastStore";

export function useDepoFarmasi(dipilih: string | null, unit = "") {
  const { data, galat, memuat, muat } = useMuat(listLokasiFarmasi);
  const pilihan = data ?? [];
  const tujuan = depoTujuan(pilihan, dipilih, unit);

  function wajib(): LokasiFarmasi | null {
    if (!tujuan) {
      toast.warning("Depo farmasi belum dipilih", data ? "Pilih depo tujuannya dulu." : "Daftar depo belum dimuat. Coba lagi, lalu pilih depo tujuannya.");
    }
    return tujuan;
  }

  return { pilihan, tujuan, wajib, galat, memuat, muat, adaData: data !== null };
}

export type DepoFarmasi = ReturnType<typeof useDepoFarmasi>;
