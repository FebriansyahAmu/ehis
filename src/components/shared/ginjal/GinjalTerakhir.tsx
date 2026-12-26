"use client";

import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { getFungsiGinjal } from "@/lib/api/ginjal/fungsiGinjal";
import { perluSesuaikanDosis } from "@/lib/ginjal/fungsiGinjal";
import { cn } from "@/lib/ui/utils";
import { tulisEgfr, tulisKreatinin } from "./RingkasanGinjal";

export function GinjalTerakhir({ kunjunganId }: { kunjunganId: string }) {
  const ambil = useCallback((signal: AbortSignal) => getFungsiGinjal(kunjunganId, signal), [kunjunganId]);
  const { data, galat } = useMuat(ambil);
  if (galat) return <p role="alert" className="mt-1.5 text-[11px] text-amber-800">Hasil kreatinin belum bisa dimuat. Periksa langsung di hasil Lab.</p>;
  if (!data) return null;
  const { ginjal } = data;
  if (!ginjal) return <p className="mt-1.5 text-[11px] text-slate-600">Belum ada hasil kreatinin di Lab.</p>;
  return (
    <p className={cn("mt-1.5 text-[11px] tabular-nums", perluSesuaikanDosis(ginjal) ? "font-medium text-amber-900" : "text-slate-600")}>
      {[tulisEgfr(ginjal), tulisKreatinin(ginjal)].filter(Boolean).join(". ")}
      {ginjal.kreatinin === null && ". Pastikan angkanya ke Lab sebelum menentukan dosis"}
      {ginjal.berubah && ". Kreatininnya sedang berubah cepat, jadi eGFR belum bisa dipegang"}
    </p>
  );
}
