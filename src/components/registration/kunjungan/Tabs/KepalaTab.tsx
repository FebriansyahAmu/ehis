import type { ReactNode } from "react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { KunjunganRecord } from "@/lib/data";

export const berpenjaminBpjs = (kunjungan: KunjunganRecord): boolean => /bpjs/i.test(kunjungan.penjamin ?? "");

export function KepalaTab({
  id, judul, keterangan, kunjungan, children,
}: {
  id?: string;
  judul: string;
  keterangan: string;
  kunjungan: KunjunganRecord;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-semibold text-slate-900">{judul}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {keterangan} <span className="font-medium text-slate-700 tabular-nums">{kunjungan.noKunjungan}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <BadgeNada tone={berpenjaminBpjs(kunjungan) ? "teal" : "slate"}>{kunjungan.penjamin || "Umum"}</BadgeNada>
        {children}
      </div>
    </header>
  );
}
