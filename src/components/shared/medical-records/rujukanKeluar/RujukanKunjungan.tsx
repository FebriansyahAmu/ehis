import { useCallback } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useMuat } from "@/hooks/useMuat";
import { getRujukanKonteks, listRujukan } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { IsiRujukan } from "./IsiRujukan";

export function RujukanKunjungan({ kunjunganId }: { kunjunganId: string }) {
  const ambil = useCallback(async (signal: AbortSignal) => {
    const [konteks, surat] = await Promise.all([getRujukanKonteks(kunjunganId, signal), listRujukan(kunjunganId, signal)]);
    return { konteks, surat };
  }, [kunjunganId]);
  const { data, galat, memuat, muat } = useMuat(ambil);

  if (data) return <IsiRujukan kunjunganId={kunjunganId} konteks={data.konteks} suratAwal={data.surat} />;
  if (galat && !memuat) return <GalatSederhana judul="Data rujukan gagal dimuat" pesan={galat} onUlang={() => void muat()} />;
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_19rem]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
