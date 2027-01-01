"use client";

import { useCallback, useState } from "react";
import { Clock, Eye, LockKeyhole, ShieldAlert, type LucideIcon } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { bacaPenolakan } from "@/lib/akses/penolakan";
import { aksesDitutup, pesanAkses, type KeadaanTerbatas, type KetBilah } from "@/lib/akses/pesanAkses";
import { getAksesPasien } from "@/lib/api/akses/akses";
import { ApiError } from "@/lib/api/client";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { CatatanSusulan } from "./CatatanSusulan";
import { DialogDarurat } from "./DialogDarurat";

const JEDA_MS = 60_000;

const TAMPILAN: Record<KeadaanTerbatas, { ikon: LucideIcon; warna: string }> = {
  susulan: { ikon: Clock, warna: "bg-sky-50 text-sky-950" },
  darurat: { ikon: ShieldAlert, warna: "bg-amber-100 text-amber-950" },
  dicatat: { ikon: Eye, warna: "bg-amber-50 text-amber-950" },
  baca: { ikon: LockKeyhole, warna: "bg-slate-200 text-slate-900" },
  ditutup: { ikon: LockKeyhole, warna: "bg-slate-200 text-slate-900" },
};

async function muatKeadaan(kunjunganId: string, signal: AbortSignal, latar: boolean): Promise<KetBilah> {
  try {
    return await getAksesPasien(kunjunganId, signal, latar);
  } catch (e) {
    const ditolak = e instanceof ApiError ? bacaPenolakan(e.details) : null;
    if (!ditolak) throw e;
    return aksesDitutup(ditolak);
  }
}

export function BilahAkses({ kunjunganId, subjek }: { kunjunganId: string; subjek: string }) {
  const [darurat, setDarurat] = useState(false);
  const { data, muat, segarkan } = useMuat(useCallback(
    (signal: AbortSignal, _lama: KetBilah | null, latar: boolean) => muatKeadaan(kunjunganId, signal, latar),
    [kunjunganId],
  ));
  useSaatBerubah(useRecordVersion(kunjunganId, "akses"), muat);
  useSaatBerubah(useRecordVersion(kunjunganId, "lokasi"), muat);
  useBerkala(segarkan, JEDA_MS);

  const pesan = data && pesanAkses(data, data.sampai ? waktuSingkat(data.sampai) : "");
  const { ikon: Ikon, warna } = pesan ? TAMPILAN[pesan.keadaan] : { ikon: Clock, warna: "bg-sky-50 text-sky-950" };
  const susulan = data?.susulan ?? [];
  const bisaDarurat = (data?.keadaan === "baca" || data?.keadaan === "ditutup") && data.bisaDarurat;

  return (
    <>
      <div className={cn("flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1", (pesan || susulan.length > 0) && ["px-4 py-1.5", warna])}>
        <div role="status" className="min-w-0 flex-1 text-xs/relaxed">
          {pesan && (
            <p className="flex items-start gap-2">
              <Ikon aria-hidden="true" className="mt-1 size-3.5 shrink-0" />
              <span><b className="font-semibold">{pesan.judul}.</b> {pesan.isi}</span>
            </p>
          )}
        </div>
        {susulan.length > 0 && <CatatanSusulan susulan={susulan} />}
        {bisaDarurat && (
          <Button type="button" variant="outline" size="xs" onClick={() => setDarurat(true)} className={cn(SENTUH, "border-slate-400 bg-white")}>
            <ShieldAlert aria-hidden="true" /> Akses darurat
          </Button>
        )}
      </div>
      {darurat && <DialogDarurat kunjunganId={kunjunganId} subjek={subjek} onTutup={() => setDarurat(false)} onDibuka={() => void muat()} />}
    </>
  );
}
