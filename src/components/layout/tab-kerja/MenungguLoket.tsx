import { useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { hitungMenungguLoket } from "@/lib/api/antrean/sesiLoket";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { MenungguLoketDTO } from "@/lib/schemas/antrean/sesiLoket";

const JEDA_MS = 30_000;
const MAKS_ANGKA = 99;

const ingatan = makeIngatan<MenungguLoketDTO>({ maks: 1, umurMs: 2 * JEDA_MS });

export function MenungguLoket() {
  const { data, segar, galat, muat } = useMuatIngat(ingatan, "loket", hitungMenungguLoket);
  const tanpaLoket = segar && data?.loket === null;

  const segarkan = useCallback(() => {
    if (!tanpaLoket) void muat();
  }, [tanpaLoket, muat]);
  useBerkala(segarkan, JEDA_MS);

  if (galat || !data?.loket || data.jumlah === 0) return null;
  return (
    <Badge className="h-4 min-w-4 bg-emerald-100 px-1 text-[10px] font-semibold text-emerald-900 tabular-nums">
      {data.jumlah > MAKS_ANGKA ? `${MAKS_ANGKA}+` : data.jumlah}
      <span className="sr-only"> pasien menunggu di {data.loket}</span>
    </Badge>
  );
}
