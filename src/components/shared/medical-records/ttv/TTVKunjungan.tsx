"use client";

import { useCallback } from "react";
import { Loader2 } from "lucide-react";
import TTVTab, { type TTVSavePayload } from "@/components/shared/medical-records/TTVTab";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import { useMuat } from "@/hooks/useMuat";
import { listObservasi, recordObservasi } from "@/lib/api/observation";
import { adalahUuid } from "@/lib/core/uuid";
import type { IGDVitalSigns, RIShift, RITTVRecord, StatusKesadaran, TriageLevel } from "@/lib/data";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { ObservationDTO } from "@/lib/schemas/observation";
import { tanggalUntukJam } from "@/lib/time/localTime";

interface Props {
  kunjunganId: string;
  contoh: { vitalSigns: IGDVitalSigns | null; statusKesadaran: StatusKesadaran; history?: RITTVRecord[] };
  triage?: TriageLevel;
  hideShift?: boolean;
}

function shiftDariJam(jam: string): RIShift {
  const h = Number(jam.slice(0, 2));
  if (h >= 7 && h < 14) return "Pagi";
  return h >= 14 && h < 21 ? "Siang" : "Malam";
}

const catatan = ({ id, tanggal, jam, shift, perawat, vitalSigns, statusKesadaran }: ObservationDTO): RITTVRecord => ({
  id, tanggal, jam, shift: shift ?? shiftDariJam(jam), perawat, vitalSigns, statusKesadaran,
});

export function TTVKunjungan({ kunjunganId, contoh, triage, hideShift }: Props) {
  const { session } = useSession();
  const nyata = adalahUuid(kunjunganId);
  const ambil = useCallback(
    async (signal: AbortSignal) => (nyata ? (await listObservasi(kunjunganId, signal)).map(catatan) : null),
    [kunjunganId, nyata],
  );
  const { data, galat, memuat, muat } = useMuat<RITTVRecord[] | null>(ambil);
  const history = nyata ? data : (contoh.history ?? []);

  if (!history && galat && !memuat) {
    return <GalatSederhana judul="Tanda vital belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />;
  }
  if (!history) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
        <Loader2 aria-hidden className="size-3.5 motion-safe:animate-spin" /> Memuat tanda vital…
      </p>
    );
  }

  const simpan = async ({ vitalSigns, statusKesadaran, shift, perawat, isIGDMode, jam }: TTVSavePayload): Promise<RITTVRecord> => {
    const dto = await recordObservasi(kunjunganId, {
      ...vitalSigns,
      statusKesadaran,
      shift: isIGDMode || hideShift ? undefined : shift,
      perawat,
      waktuObservasi: isIGDMode && jam ? `${tanggalUntukJam(jam)}T${jam}` : undefined,
    });
    emitRecordChange(kunjunganId, "observation");
    return catatan(dto);
  };

  return (
    <TTVTab
      vitalSigns={history[0]?.vitalSigns ?? contoh.vitalSigns}
      statusKesadaran={history[0]?.statusKesadaran ?? contoh.statusKesadaran}
      history={history}
      triage={triage}
      onSave={nyata ? simpan : undefined}
      recordedBy={session?.namaTampil}
      hideShift={hideShift}
    />
  );
}
