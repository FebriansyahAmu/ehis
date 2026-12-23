"use client";

// Potongan UI bersama halaman Monitoring · Pengaturan · Referensi antrean: kepala halaman, tab garis
// yang tersimpan di URL (?tab=), catatan, dan dialog konfirmasi. Komponen shadcn: Tabs · Dialog · Button.

import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Info, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BADGE, type BadgeTone } from "@/components/bpjs/shared/badge";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";

export const TOMBOL_UTAMA = "bg-emerald-600 text-white hover:bg-emerald-700";
export const TOMBOL_BAHAYA = "bg-rose-600 text-white hover:bg-rose-700";
export { SENTUH };

/** Pembungkus halaman: aksen + jarak yang sama dengan Antrean list. */
export function Halaman({ children }: { children: ReactNode }) {
  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      {children}
    </div>
  );
}

export function KepalaHalaman({ ikon: Ikon, judul, deskripsi, children }: { ikon: LucideIcon; judul: string; deskripsi: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
        <Ikon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <h1 className="text-sm font-semibold">{judul}</h1>
        <p className="text-xs text-muted-foreground">{deskripsi}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-1.5">{children}</div>}
    </header>
  );
}

export function useParamUrl(nama: string): [string | null, (nilai: string | null) => void] {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const ubah = (nilai: string | null) => {
    const p = new URLSearchParams(params);
    if (nilai === null) p.delete(nama);
    else p.set(nama, nilai);
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return [params.get(nama), ubah];
}

export function useTabUrl<T extends string>(kunci: readonly T[]): [T, (v: string) => void] {
  const [mentah, ubah] = useParamUrl("tab");
  const tab = kunci.find((k) => k === mentah) ?? kunci[0];
  return [tab, (v) => ubah(v === kunci[0] ? null : v)];
}

export interface OpsiTab<T extends string> {
  value: T;
  label: string;
  ikon: LucideIcon;
  lencana?: { teks: ReactNode; tone: BadgeTone; ket: string };
}

/** Deret tab satu baris (bergulir bila sempit); tab aktif ditandai garis bawah, bukan warna saja. */
export function DeretTab<T extends string>({ label, opsi }: { label: string; opsi: readonly OpsiTab<T>[] }) {
  return (
    <TabsList variant="line" aria-label={label} className="h-9 w-full justify-start overflow-x-auto overflow-y-hidden border-b border-slate-200 p-0">
      {opsi.map(({ value, label: teks, ikon: Ikon, lencana }) => (
        <TabsTrigger
          key={value}
          value={value}
          className="flex-none px-2.5 text-xs after:bg-emerald-700 group-data-[orientation=horizontal]/tabs:after:bottom-0 data-[state=active]:text-emerald-800"
        >
          <Ikon className="size-3.5" aria-hidden="true" />
          {teks}
          {lencana && (
            <span className={cn("rounded-full px-1.5 text-[10px]/4 font-semibold tabular-nums", BADGE[lencana.tone])}>
              {lencana.teks}
              <span className="sr-only"> {lencana.ket}</span>
            </span>
          )}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

const NADA_CATATAN = { netral: "bg-slate-50 text-slate-700", amber: "bg-amber-50 text-amber-900" } as const;

export function Catatan({ nada = "netral", children, className }: { nada?: keyof typeof NADA_CATATAN; children: ReactNode; className?: string }) {
  return (
    <div role="note" className={cn("flex items-start gap-2 rounded-lg px-3 py-2 text-xs/relaxed", NADA_CATATAN[nada], className)}>
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Konfirmasi sebelum tindakan yang membuang data. Fokus awal di "Batal" (elemen pertama). */
export function DialogKonfirmasi({
  open, onOpenChange, judul, deskripsi, aksi, bahaya = false, onSetuju, children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  judul: string;
  deskripsi: ReactNode;
  aksi: string;
  bahaya?: boolean;
  onSetuju: () => void;
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-accent="emerald" showCloseButton={false} role="alertdialog" className="max-h-[85dvh] gap-3 overflow-y-auto rounded-xl border-0 p-5 sm:max-w-md">
        <DialogHeader className="gap-1.5 text-left">
          <DialogTitle className="text-sm font-semibold">{judul}</DialogTitle>
          <DialogDescription className="text-xs/relaxed">{deskripsi}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter className="flex-row justify-end">
          <Button type="button" variant="ghost" size="xs" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            type="button"
            size="xs"
            className={bahaya ? TOMBOL_BAHAYA : TOMBOL_UTAMA}
            onClick={() => {
              onSetuju();
              onOpenChange(false);
            }}
          >
            {aksi}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function KerangkaHalaman() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman" className="flex flex-col gap-4 p-4 sm:p-5">
      <Skeleton className="h-8 w-64 rounded-lg" />
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
