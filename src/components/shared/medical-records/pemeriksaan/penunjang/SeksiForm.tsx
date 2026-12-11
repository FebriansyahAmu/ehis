"use client";

// Satu seksi katalog → Card shadcn berisi grid 6 kolom (container query). Isian tersembunyi (tampil=false)
// tidak dirender; seksi audiogram memakai widget khusus.

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { cn } from "@/lib/ui/utils";
import type { FormPenunjang, Isian, KonteksPasien, Nilai, NilaiBaris, Seksi } from "@/lib/pemeriksaan/penunjang";
import { jumlahTerisi } from "@/lib/pemeriksaan/penunjang";
import { IsianField, kelasLebar } from "./IsianField";
import { IsianTabel } from "./IsianTabel";
import { Audiogram } from "./Audiogram";

export function SeksiForm({
  form, seksi, nomor, data, onChange, konteks,
}: {
  form: FormPenunjang;
  seksi: Seksi;
  nomor: number;
  data: Isian;
  onChange: (key: string, v: Nilai | undefined) => void;
  konteks: KonteksPasien;
}) {
  const { terisi, total } = jumlahTerisi(form, data, seksi.id);
  const judulId = `seksi-${form.singkat}-${seksi.id}`;
  return (
    <Card id={judulId} aria-labelledby={`${judulId}-t`} role="region" className="scroll-mt-4 gap-3 py-3 shadow-xs">
      <CardHeader className="gap-0.5 px-4">
        <CardTitle id={`${judulId}-t`} className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <span className="grid size-5 place-items-center rounded-md bg-indigo-50 text-[10px] font-bold tabular-nums text-indigo-700">{nomor}</span>
          {seksi.judul}
        </CardTitle>
        {seksi.ket && <CardDescription className="text-[11px] leading-snug">{seksi.ket}</CardDescription>}
        <CardAction>
          <span className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums",
            terisi === 0 ? "bg-slate-100 text-slate-500" : terisi === total ? "bg-emerald-50 text-emerald-700" : "bg-indigo-50 text-indigo-700",
          )}>
            {terisi}/{total} terisi
          </span>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        {seksi.widget === "audiogram" ? (
          <Audiogram defs={seksi.isian} data={data} onChange={onChange} konteks={konteks} />
        ) : (
          <div className="grid grid-cols-6 gap-x-3 gap-y-3.5">
            {seksi.isian.map((def) => {
              if (def.tampil && !def.tampil(data)) return null;
              return (
                <div key={def.key} className={kelasLebar(def)}>
                  {def.tipe === "tabel" ? (
                    <IsianTabel
                      def={def}
                      value={Array.isArray(data[def.key]) ? (data[def.key] as NilaiBaris[]) : []}
                      onChange={(v) => onChange(def.key, v)}
                      konteks={konteks}
                    />
                  ) : (
                    <IsianField def={def} value={data[def.key]} onChange={(v) => onChange(def.key, v)} konteks={konteks} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
