import { useState, type ReactNode } from "react";
import { ClipboardList, RefreshCw, type LucideIcon } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import type { MuatanRiwayat } from "./useRiwayatOrder";

export type KelompokOrder = "belum" | "proses" | "selesai" | "lain";

const SARINGAN: { value: KelompokOrder | "semua"; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "belum", label: "Belum diterima" },
  { value: "proses", label: "Diproses" },
  { value: "selesai", label: "Selesai" },
];

interface Props<T extends { id: string; status: string }> {
  nama: string;
  sumber: string;
  ikon?: LucideIcon;
  riwayat: MuatanRiwayat<T>;
  kelompok: (status: string) => KelompokOrder;
  children: (order: T) => ReactNode;
}

export function BingkaiRiwayat<T extends { id: string; status: string }>({
  nama, sumber, ikon: Ikon = ClipboardList, riwayat: { data, galat, memuat, muat, tersimpan }, kelompok, children,
}: Props<T>) {
  const [saringan, setSaringan] = useState<KelompokOrder | "semua">("semua");
  if (!tersimpan) return null;

  const cocok = (nilai: KelompokOrder | "semua") => (data ?? []).filter((o) => nilai === "semua" || kelompok(o.status) === nilai);
  const tampil = cocok(saringan);

  return (
    <section aria-label={`Riwayat ${nama}`} data-accent="emerald" className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Ikon size={14} /></span>
          <div>
            <h3 className="text-xs font-semibold text-slate-800">Riwayat {nama}</h3>
            <p className="text-[11px] text-slate-500">Status pengerjaan dari {sumber}</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="xs" className={SENTUH} aria-disabled={memuat} onClick={() => !memuat && void muat()}>
          <RefreshCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
          Muat ulang
        </Button>
      </div>

      {galat && <div className="p-3"><GalatMuatan sebutan={`Riwayat ${nama}`} adaData={!!data} galat={galat} onUlang={() => void muat()} /></div>}

      {data ? (
        <>
          <div className="border-b border-slate-100 px-4 py-2.5">
            <Segmen label={`Saring riwayat ${nama}`} value={saringan} onChange={setSaringan} opsi={SARINGAN.map((s) => ({ ...s, n: cocok(s.value).length }))} />
          </div>
          {tampil.length > 0 ? (
            <ul className="divide-y divide-slate-100">{tampil.map((o) => <li key={o.id}>{children(o)}</li>)}</ul>
          ) : (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              {data.length === 0 ? `Belum ada ${nama} pada kunjungan ini.` : "Tidak ada order pada saringan ini."}
            </p>
          )}
        </>
      ) : memuat && (
        <div role="status" aria-label={`Memuat riwayat ${nama}`} className="space-y-2 p-4">
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      )}
    </section>
  );
}
