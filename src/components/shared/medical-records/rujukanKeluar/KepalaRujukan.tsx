import type { ReactNode } from "react";
import { AlertTriangle, ShieldCheck, Stethoscope } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { cn } from "@/lib/ui/utils";

function Butir({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-1">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-800 tabular-nums">{children}</dd>
    </div>
  );
}

export function KepalaRujukan({ konteks: { jenis, peserta, sep, dokterPerujuk, alasanUmum }, contoh }: { konteks: RujukanKonteksDTO; contoh: boolean }) {
  const jkn = jenis === "jkn";
  const Ikon = jkn ? ShieldCheck : Stethoscope;
  return (
    <Card className="gap-0 py-2.5">
      <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1",
            jkn ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-700 ring-slate-200",
          )}
        >
          <Ikon aria-hidden="true" className="size-3.5" />
          {jkn ? "Rujukan JKN · V-Claim" : "Surat rujukan RS"}
        </span>
        <dl className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-[11px]">
          <Butir label="Pasien">{peserta.nama}</Butir>
          <Butir label="No. RM">{peserta.noMr}</Butir>
          {jkn && <Butir label="No. SEP">{sep?.noSep}</Butir>}
          {jkn && peserta.noKartuSamar && <Butir label="Kartu">{peserta.noKartuSamar}</Butir>}
          <Butir label="Perujuk">{dokterPerujuk || "—"}</Butir>
        </dl>
        {contoh && <span className="ml-auto rounded bg-amber-50 px-1.5 py-px text-[10px] font-medium text-amber-800 ring-1 ring-amber-200">Data contoh — tidak tersimpan</span>}
      </CardContent>
      {alasanUmum && (
        <p className="mx-4 mt-2 flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 ring-1 ring-amber-200">
          <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          {alasanUmum}
        </p>
      )}
    </Card>
  );
}
