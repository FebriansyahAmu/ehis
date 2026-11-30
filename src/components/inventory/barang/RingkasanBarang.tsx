"use client";

// Ringkasan stok lokasi terpilih. Tiga ubin = PINTASAN saringan status (tombol aria-pressed yang
// tersinkron dengan grup saringan di bilah alat): Semua barang · Perlu pesan ulang · Habis.
// Nilai stok hanya informasi. Jumlah kolom mengikuti lebar wadah (container query).
// Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import { AlertTriangle, Boxes, PackageX, Wallet, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { angka, rp, rpRingkas } from "../beranda/berandaShared";
import type { SaringStatus } from "./barangShared";

type Nada = "emerald" | "rose" | "amber" | "slate";

const IKON_NADA: Record<Nada, string> = {
  emerald: "bg-emerald-100 text-emerald-700",
  rose: "bg-rose-100 text-rose-700",
  amber: "bg-amber-100 text-amber-700",
  slate: "bg-slate-100 text-slate-600",
};

export interface StatBarang {
  jumlah: number;
  nilai: number;
  perlu: number;
  habis: number;
  dipesan: number;
}

interface Ubin {
  kunci: string;
  label: string;
  ikon: LucideIcon;
  nada: Nada;
  nilai: ReactNode;
  ket: ReactNode;
  saring?: SaringStatus;
  utama?: boolean;
}

export default function RingkasanBarang({
  siap,
  stat,
  saring,
  onSaring,
}: {
  siap: boolean;
  stat: StatBarang;
  saring: SaringStatus;
  onSaring: (s: SaringStatus) => void;
}) {
  const ubin: Ubin[] = [
    {
      kunci: "nilai",
      label: "Nilai stok lokasi",
      ikon: Wallet,
      nada: "emerald",
      utama: true,
      nilai: rpRingkas(stat.nilai),
      ket: <>{rp(stat.nilai)}</>,
    },
    {
      kunci: "semua",
      label: "Barang di lokasi",
      ikon: Boxes,
      nada: "slate",
      nilai: angka(stat.jumlah),
      ket: stat.dipesan > 0 ? `${angka(stat.dipesan)} punya stok dipesan` : "Obat + BMHP ter-assign",
      saring: "semua",
    },
    {
      kunci: "perlu",
      label: "Perlu pesan ulang",
      ikon: AlertTriangle,
      nada: "amber",
      nilai: angka(stat.perlu),
      ket: stat.perlu > 0 ? "Habis, kritis, atau rendah" : "Semua di atas titik pesan ulang",
      saring: "perlu",
    },
    {
      kunci: "habis",
      label: "Habis",
      ikon: PackageX,
      nada: "rose",
      nilai: angka(stat.habis),
      ket: stat.habis > 0 ? "Stok 0 di lokasi ini" : "Tidak ada yang habis",
      saring: "Habis",
    },
  ];

  return (
    <section aria-labelledby="ringkasan-barang" className="@container">
      <h2 id="ringkasan-barang" className="sr-only">
        Ringkasan stok lokasi
      </h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {ubin.map((u) => (
          <li key={u.kunci} className={cn(u.utama && "col-span-2 @2xl:col-span-1")}>
            {siap ? <IsiUbin u={u} aktif={u.saring !== undefined && u.saring === saring} onSaring={onSaring} /> : <Skeleton className="h-23 rounded-xl bg-white" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function IsiUbin({ u, aktif, onSaring }: { u: Ubin; aktif: boolean; onSaring: (s: SaringStatus) => void }) {
  const Ikon = u.ikon;
  const isi = (
    <>
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", IKON_NADA[u.nada])}>
          <Ikon className="size-3.5" />
        </span>
        <span className="truncate text-[11px] font-medium text-muted-foreground">{u.label}</span>
      </span>
      <span className="mt-2 block truncate text-xl leading-tight font-semibold tracking-tight tabular-nums">{u.nilai}</span>
      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground tabular-nums">{u.ket}</span>
    </>
  );
  const dasar = cn("block h-full w-full rounded-xl bg-white p-3 text-left shadow-xs", u.utama && "ring-1 ring-emerald-200/70 ring-inset");

  if (u.saring === undefined) return <div className={dasar}>{isi}</div>;
  const saring = u.saring;
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={() => onSaring(saring)}
      className={cn(
        dasar,
        "transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
        "aria-pressed:bg-emerald-50/60 aria-pressed:ring-1 aria-pressed:ring-emerald-300 aria-pressed:ring-inset",
      )}
    >
      <span className="sr-only">Saring: </span>
      {isi}
    </button>
  );
}
