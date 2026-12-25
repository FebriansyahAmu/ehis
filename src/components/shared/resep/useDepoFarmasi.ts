import { useMuat } from "@/hooks/useMuat";
import { listLokasiFarmasi } from "@/lib/api/master/lokasiFarmasi";
import { DEPO_OPTIONS } from "./resepShared";

const DEPO_UNIT: Record<string, string> = { IGD: "Depo IGD", "Rawat Inap": "Depo Rawat Inap" };
const DEPO_POLI = "Apotek Rawat Jalan";

export function useDepoFarmasi(dipilih: string | null, unit = "") {
  const { data } = useMuat(listLokasiFarmasi);
  const lokasi = data ?? [];
  const pilihan: string[] = lokasi.length > 0 ? lokasi.map((l) => l.nama) : [...DEPO_OPTIONS];
  const nama = [dipilih, DEPO_UNIT[unit] ?? DEPO_POLI].find((n) => n !== null && pilihan.includes(n)) ?? pilihan[0];
  const terpilih = lokasi.find((l) => l.nama === nama);

  return { nama, pilihan, kode: terpilih?.kode, id: terpilih?.id ?? null };
}
