"use client";

import { useCallback, useId } from "react";
import { useCan } from "@/components/auth/Can";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { listKonsultasiWorklist, type KonsultasiWorklistDTO } from "@/lib/api/konsultasi/konsultasi";
import { DaftarKonsultasi } from "./DaftarKonsultasi";

const JEDA_MS = 60_000;

export function KonsultasiUntukAnda() {
  return useCan()("clinical.konsultasi", "update") ? <Isi /> : null;
}

function Isi() {
  const idJudul = useId();
  const { data, galat, muat, segarkan } = useMuat(useCallback(
    (signal: AbortSignal, _lama: KonsultasiWorklistDTO[] | null, latar: boolean) => listKonsultasiWorklist("aktif", signal, latar),
    [],
  ));
  useBerkala(segarkan, JEDA_MS);

  if (!galat && !data?.length) return null;
  return (
    <section aria-labelledby={idJudul}>
      <h2 id={idJudul} className="mb-2.5 text-sm font-semibold text-slate-900">Konsultasi untuk Anda</h2>
      <GalatMuatan sebutan="Konsultasi untuk Anda" adaData={data !== null} galat={galat} onUlang={() => void muat()} />
      {data && data.length > 0 && <DaftarKonsultasi items={data} />}
    </section>
  );
}
