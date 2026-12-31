import { useCallback } from "react";
import { useCan } from "@/components/auth/Can";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getPenilaianIntensif } from "@/lib/api/intensif/penilaian";
import type { PenilaianIntensifDTO } from "@/lib/schemas/intensif/penilaian";
import { FormPenilaian } from "../kriteria/FormPenilaian";
import { PerluKonfirmasi } from "../kriteria/PerluKonfirmasi";
import { TanpaKriteria } from "../kriteria/TanpaKriteria";
import { PenilaianTerakhir } from "./PenilaianTerakhir";

interface Props {
  kunjunganId: string;
  penilaian: PenilaianIntensifDTO | null;
  onTersimpan: () => Promise<void>;
}

export function LangkahKesiapan({ kunjunganId, penilaian, onTersimpan }: Props) {
  const bolehMenilai = useCan()("clinical.intensif", "create");
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getPenilaianIntensif(kunjunganId, signal), [kunjunganId]));

  if (!data) {
    return (
      <div className="p-4">
        {galat
          ? <GalatSederhana judul="Kriteria keluar tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />
          : <Skeleton aria-label="Memuat kriteria keluar" className="h-64 rounded-xl" />}
      </div>
    );
  }

  return (
    <div className="@container flex flex-col gap-4 bg-slate-50/70 p-3 sm:p-4">
      {penilaian && <PerluKonfirmasi kunjunganId={kunjunganId} riwayat={[penilaian]} onBerubah={onTersimpan} />}
      {penilaian && <PenilaianTerakhir penilaian={penilaian} />}
      {!data.bahan && <TanpaKriteria tempat={data.tempat} />}
      {data.bahan && (bolehMenilai
        ? <FormPenilaian kunjunganId={kunjunganId} arah="Keluar" bahan={data.bahan} dokterSendiri={data.dokterSendiri} onTersimpan={onTersimpan} onMuatUlang={muat} />
        : <Catatan>Akun Anda hanya bisa melihat penilaian yang sudah tersimpan.</Catatan>)}
    </div>
  );
}
