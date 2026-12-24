import { useParamUrl } from "@/hooks/useParamUrl";
import { TANGGAL } from "@/lib/schemas/antrean/nilai";

export function useTanggalUrl(hariIni: string, maks = hariIni): [string, (tanggal: string) => void] {
  const [mentah, ubah] = useParamUrl("tanggal");
  const sah = TANGGAL.safeParse(mentah).data;
  const tanggal = sah && sah <= maks ? sah : hariIni;
  return [tanggal, (pilihan) => ubah(pilihan === hariIni || pilihan > maks ? null : pilihan)];
}
