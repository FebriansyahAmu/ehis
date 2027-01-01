"use client";

import { useCallback } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { UUID_RE } from "@/components/shared/medical-records/ventilator/ventilatorUi";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { getRingkasResusitasi } from "@/lib/api/batasTerapi/batasTerapi";
import { artiStatus } from "@/lib/batas-terapi/status";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { cn } from "@/lib/ui/utils";
import { catatanLama, tampilanStatus } from "./tampilanStatus";

const JEDA_MS = 60_000;

const NADA = {
  emerald: "bg-emerald-50 text-emerald-900 ring-emerald-200 hover:bg-emerald-100",
  rose: "bg-rose-600 text-white ring-rose-700 hover:bg-rose-700 hover:text-white",
  slate: "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50",
  amber: "bg-amber-50 text-amber-950 ring-amber-300 hover:bg-amber-100",
};

const CHIP = "h-6.5 shrink-0 gap-1.5 rounded-lg px-2.5 text-xs font-semibold shadow-sm ring-1 ring-inset pointer-coarse:h-9";

interface Props {
  kunjunganId: string;
  onBuka: () => void;
}

export const ChipResusitasi = (props: Props) => (UUID_RE.test(props.kunjunganId) ? <IsiChip {...props} /> : null);

function IsiChip({ kunjunganId, onBuka }: Props) {
  const { data, galat, muat, segarkan } = useMuat(useCallback(
    (signal: AbortSignal, _lama: RingkasResusitasiDTO | null, latar: boolean) => getRingkasResusitasi(kunjunganId, signal, latar),
    [kunjunganId],
  ));
  useSaatBerubah(useRecordVersion(kunjunganId, "resusitasi"), muat);
  useBerkala(segarkan, JEDA_MS);

  if (!data) {
    return galat ? (
      <Button type="button" size="xs" variant="ghost" onClick={() => void muat()} className={cn(CHIP, NADA.amber)}>
        <RotateCcw aria-hidden="true" /> Status resusitasi gagal dimuat, coba lagi
      </Button>
    ) : <Skeleton aria-label="Memuat status resusitasi" className="h-6.5 w-44 shrink-0 rounded-lg" />;
  }

  const { status, tinjau } = data;
  const { label, arti } = artiStatus(status);
  const { ikon: Ikon, nada } = tampilanStatus(status);
  const catatan = [catatanLama(data), tinjau && "perlu ditinjau ulang", galat && "belum bisa diperbarui"].filter(Boolean).join(", ");
  return (
    <Button type="button" size="xs" variant="ghost" title={arti} onClick={onBuka} className={cn(CHIP, NADA[nada])}>
      <Ikon aria-hidden="true" />
      {label}
      {catatan && <span className="flex items-center gap-1 rounded-md bg-amber-100 px-1.5 text-[11px] font-medium text-amber-950"><TriangleAlert aria-hidden="true" /> {catatan}</span>}
    </Button>
  );
}
