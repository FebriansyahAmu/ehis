import { useCallback } from "react";
import { DaftarPoct } from "@/components/shared/medical-records/poct/DaftarPoct";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getPoctOrder } from "@/lib/api/lab/poct";

export function PoctPane({ labOrderId }: { labOrderId: string }) {
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getPoctOrder(labOrderId, signal), [labOrderId]));

  return (
    <section aria-labelledby="judul-poct-lab" className="space-y-2 rounded-xl bg-white px-4 py-3 shadow-xs ring-1 ring-slate-200">
      <h2 id="judul-poct-lab" className="text-sm font-semibold text-slate-900">Hasil POCT di kunjungan ini</h2>
      <p className="text-[11px] text-slate-600">
        Dicatat petugas ruangan dari tab Order Lab di rekam medis. Metodenya beda dengan alat Laboratorium, jadi hasilnya tidak dipakai di grafik tren dan pembanding hasil sebelumnya.
      </p>
      <GalatMuatan sebutan="Hasil POCT" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton className="h-16 w-full" />}
      {data && <DaftarPoct hasil={data} />}
    </section>
  );
}
