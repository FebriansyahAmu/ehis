import { useCallback } from "react";
import { useSession } from "@/contexts/SessionContext";
import { useMuat } from "@/hooks/useMuat";
import { getPenilaianIntensif, konfirmasiPenilaianIntensif } from "@/lib/api/intensif/penilaian";
import { tulisKeputusan } from "@/lib/intensif/jawaban";
import type { PenilaianIntensifDTO } from "@/lib/schemas/intensif/penilaian";
import { toast } from "@/lib/ui/toastStore";
import { menungguSaya } from "./isianPenilaian";
import { PanelKonfirmasi } from "./PanelKonfirmasi";

export function PerluKonfirmasi({ kunjunganId, riwayat, onBerubah, className }: {
  kunjunganId: string;
  riwayat: readonly PenilaianIntensifDTO[];
  onBerubah: () => Promise<void>;
  className?: string;
}) {
  const { session } = useSession();
  const daftar = riwayat.filter((p) => menungguSaya(p, session?.pegawaiId)).map((p) => ({ ...p, subjek: p.ruanganNama, keputusan: tulisKeputusan(p) }));
  return (
    <PanelKonfirmasi
      daftar={daftar}
      className={className}
      onKonfirmasi={async ({ id, keputusan }) => {
        await konfirmasiPenilaianIntensif(kunjunganId, id);
        toast.success("Penilaian dikonfirmasi", keputusan);
        await onBerubah();
      }}
    />
  );
}

export function PerluKonfirmasiDokter({ kunjunganId }: { kunjunganId: string }) {
  const { data, muat } = useMuat(useCallback((signal: AbortSignal) => getPenilaianIntensif(kunjunganId, signal), [kunjunganId]));
  return data && <PerluKonfirmasi kunjunganId={kunjunganId} riwayat={data.riwayat} onBerubah={muat} className="mb-4" />;
}
