import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { cn } from "@/lib/ui/utils";

export interface Lencana {
  teks: string;
  gaya: string;
}

interface Props<T> {
  judul: string;
  keterangan: string;
  ikon: LucideIcon;
  ambil: (signal: AbortSignal) => Promise<T | null>;
  lencana: (hasil: T) => Lencana[];
  onTutup: () => void;
  children: (hasil: T) => ReactNode;
}

export function DialogHasil<T>({ judul, keterangan, ikon: Ikon, ambil, lencana, onTutup, children }: Props<T>) {
  const { data, galat, memuat, segar, muat } = useMuat<T | null>(ambil);

  return (
    <Dialog open onOpenChange={(buka) => !buka && onTutup()}>
      <DialogContent data-accent="emerald" className="flex max-h-[90dvh] flex-col gap-0 rounded-xl border-0 p-0 sm:max-w-2xl">
        <DialogHeader className="gap-1.5 border-b border-slate-100 px-5 py-4 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <Ikon aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
            {judul}
          </DialogTitle>
          <DialogDescription className="text-xs/relaxed">{keterangan}</DialogDescription>
          {data && (
            <div className="flex flex-wrap gap-1.5 empty:hidden">
              {lencana(data).map(({ teks, gaya }) => <Badge key={teks} className={cn("text-[11px]", gaya)}>{teks}</Badge>)}
            </div>
          )}
        </DialogHeader>
        <div className="relative min-h-40 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <GalatMuatan sebutan="Hasil pemeriksaan" adaData={!!data} galat={galat} onUlang={() => void muat()} />
          {data && children(data)}
          {!data && memuat && (
            <div role="status" aria-label="Memuat hasil" className="space-y-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-24" />
            </div>
          )}
          {!data && !memuat && segar && !galat && (
            <p className="py-10 text-center text-xs text-slate-600">Hasil belum dirilis.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PenandaTangan({ baris, catatan, children }: { baris: [string, string][]; catatan: string | null; children?: ReactNode }) {
  return (
    <div className="space-y-2.5 rounded-xl bg-slate-50 px-3.5 py-3 text-xs">
      <dl className="grid gap-3 sm:grid-cols-3">
        {baris.map(([judul, isi]) => (
          <div key={judul}>
            <dt className="text-[11px] text-slate-600">{judul}</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">{isi || "—"}</dd>
          </div>
        ))}
      </dl>
      {catatan && <p className="border-t border-slate-200 pt-2.5 text-slate-700"><span className="font-semibold">Catatan validator:</span> {catatan}</p>}
      {children}
    </div>
  );
}
