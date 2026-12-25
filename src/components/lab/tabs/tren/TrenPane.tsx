"use client";

import { useMemo, useState } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Skeleton } from "@/components/ui/skeleton";
import { batasDelta } from "@/lib/lab/deltaCheck";
import type { TrenLabDTO, TrenParameterDTO } from "@/lib/schemas/lab/trenLab";
import { cn } from "@/lib/ui/utils";
import { GrafikTren } from "./GrafikTren";
import { denganDelta, urutkanParameter } from "./skalaTren";
import { fmtTanggal, LencanaDelta, tampilFlag } from "./tampilTren";
import { useTrenLab } from "./useTrenLab";

export function TrenPane({ labOrderId }: { labOrderId: string }) {
  const { data, galat, muat } = useTrenLab(labOrderId);
  return (
    <div className="space-y-3">
      <header>
        <h3 className="text-sm font-semibold text-slate-900">Tren hasil</h3>
        <p className="text-xs text-slate-600">Hasil pasien ini yang sudah divalidasi, dari semua kunjungan (30 order terakhir).</p>
      </header>
      {galat && <GalatSederhana judul="Tren hasil belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      {!data && !galat && <Skeleton aria-busy="true" aria-label="Memuat tren hasil" className="h-64 w-full rounded-xl" />}
      {data?.parameter.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center text-xs text-slate-600">
          Belum ada hasil. Tren muncul sesudah hasil pertama disimpan.
        </p>
      )}
      {data && data.parameter.length > 0 && <IsiTren tren={data} />}
    </div>
  );
}

function IsiTren({ tren }: { tren: TrenLabDTO }) {
  const parameter = useMemo(() => urutkanParameter(tren.parameter, tren.labOrderId), [tren]);
  const [dipilih, setDipilih] = useState<string | null>(null);
  const aktif = parameter.find((p) => p.kunci === dipilih) ?? parameter[0];
  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <ul className="relative flex max-h-[32rem] flex-col gap-1.5 overflow-y-auto p-0.5">
        {parameter.map((p) => (
          <li key={p.kunci}>
            <PilihanParameter parameter={p} aktif={p === aktif} onPilih={() => setDipilih(p.kunci)} />
          </li>
        ))}
      </ul>
      <RincianTren parameter={aktif} labOrderId={tren.labOrderId} />
    </div>
  );
}

function PilihanParameter({ parameter, aktif, onPilih }: { parameter: TrenParameterDTO; aktif: boolean; onPilih: () => void }) {
  const titik = denganDelta(parameter);
  const akhir = titik[titik.length - 1];
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={onPilih}
      className={cn(
        "flex w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-3 py-2 text-left ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600",
        aktif ? "bg-sky-50 ring-sky-400" : "bg-white ring-slate-200 hover:ring-sky-300",
      )}
    >
      <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-900">{parameter.nama}</span>
      <span className={cn("text-xs font-semibold tabular-nums", tampilFlag(akhir.flag).teks)}>
        {akhir.nilai} <span className="text-[11px] font-normal text-slate-600">{parameter.satuan}</span>
      </span>
      <span className="flex w-full items-center justify-between gap-2 text-[11px] text-slate-600">
        {titik.length} hasil
        {akhir.delta && <LencanaDelta delta={akhir.delta} />}
      </span>
    </button>
  );
}

function RincianTren({ parameter, labOrderId }: { parameter: TrenParameterDTO; labOrderId: string }) {
  const titik = denganDelta(parameter);
  const batas = batasDelta(parameter.nama, parameter.satuan);
  return (
    <section aria-label={`Tren ${parameter.nama}`} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div>
        <h4 className="text-sm font-semibold text-slate-900">{parameter.nama}</h4>
        <p className="text-xs text-slate-600 tabular-nums">
          Rujukan {parameter.rujukan} {parameter.satuan}
          {batas && ` · perlu dicek bila ${batas}`}
        </p>
      </div>
      <GrafikTren parameter={parameter} titik={titik} />
      <div role="region" aria-label={`Riwayat ${parameter.nama}`} tabIndex={0} className="relative overflow-x-auto focus-visible:outline-2 focus-visible:outline-sky-600">
        <table className="w-full min-w-[28rem] text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-left text-[11px] text-slate-600">
              {["Diterima", "Nilai", "Status", "Perubahan", "No. order"].map((k) => (
                <th key={k} scope="col" className="py-1.5 pr-3 font-medium">{k}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {titik.toReversed().map((t) => (
              <tr key={t.labOrderId} className={cn(t.labOrderId === labOrderId && "bg-sky-50")}>
                <td className="py-1.5 pr-3">{fmtTanggal(t.waktu)}</td>
                <td className="py-1.5 pr-3 font-semibold text-slate-900">{t.nilai}</td>
                <td className={cn("py-1.5 pr-3", tampilFlag(t.flag).teks)}>
                  {tampilFlag(t.flag).label}
                  {!t.divalidasi && <span className="block text-[11px] text-slate-600">belum divalidasi</span>}
                </td>
                <td className="py-1.5 pr-3">{t.delta ? <LencanaDelta delta={t.delta} /> : "—"}</td>
                <td className="py-1.5">
                  {t.noOrder}
                  {t.labOrderId === labOrderId && <span className="ml-1 text-sky-800">(order ini)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
