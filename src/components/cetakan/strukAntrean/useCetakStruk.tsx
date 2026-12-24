import { useEffect, useState } from "react";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { StrukAntrean } from "./StrukAntrean";
import type { IsiStruk } from "./isiStruk";

export function useCetakStruk() {
  const { lebar } = useAturanApm();
  const [struk, setStruk] = useState<IsiStruk | null>(null);
  useRsProfil();

  useEffect(() => {
    if (!struk) return;
    const selesai = () => setStruk(null);
    window.addEventListener("afterprint", selesai);
    window.print();
    return () => window.removeEventListener("afterprint", selesai);
  }, [struk]);

  return { cetak: setStruk, lembar: struk && <StrukAntrean {...struk} lebar={lebar} /> };
}
