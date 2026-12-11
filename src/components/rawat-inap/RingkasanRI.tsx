"use client";

// Ringkasan landing Rawat Inap — 5 ubin sorotan. Tiap ubin = SATU aksi (tombol): BOR & tersedia
// membuka peta tempat tidur (tersaring), dirawat & pulang menyaring census, order menunggu
// menggulir ke daftar order. Ubin "Order menunggu" disorot amber bila ada order belum diterima.
// Jumlah kolom mengikuti lebar wadah (container query). Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import { BedDouble, Inbox, LogOut, Users, Activity, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { borTone, type BedCounts } from "./riLandingShared";

type Nada = "emerald" | "sky" | "amber" | "slate";

const IKON_NADA: Record<Nada, string> = {
  emerald: "bg-emerald-100 text-emerald-700",
  sky: "bg-sky-100 text-sky-700",
  amber: "bg-amber-100 text-amber-700",
  slate: "bg-slate-100 text-slate-600",
};

export interface RingkasanAksi {
  bukaPeta: (status: "all" | "available") => void;
  saringCensus: (status: "Aktif" | "Pulang Hari Ini") => void;
  lihatOrder: () => void;
}

interface Ubin {
  kunci: string;
  label: string;
  ikon: LucideIcon;
  nada: Nada;
  nilai: ReactNode;
  ket: ReactNode;
  aksi: () => void;
  petunjuk: string;
  utama?: boolean;
  sorot?: boolean;
  bawah?: ReactNode;
}

export function RingkasanRI({
  siap, beds, dirawat, masukHariIni, order, pulangHariIni, aksi,
}: {
  siap: boolean;
  beds: BedCounts | null;
  dirawat: number;
  masukHariIni: number;
  order: number;
  pulangHariIni: number;
  aksi: RingkasanAksi;
}) {
  const tone = borTone(beds?.bor ?? 0);
  const ubin: Ubin[] = [
    {
      kunci: "bor",
      label: "BOR",
      ikon: Activity,
      nada: "emerald",
      utama: true,
      nilai: beds ? <span className={tone.text}>{beds.bor}<span className="text-sm font-medium text-slate-400">%</span></span> : "—",
      ket: beds ? <>{tone.label} · {beds.occupied}/{beds.active} bed aktif terisi</> : "Belum dimuat",
      bawah: beds && (
        <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <span className={cn("block h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none", tone.bar)} style={{ width: `${Math.min(100, beds.bor)}%` }} />
        </span>
      ),
      aksi: () => aksi.bukaPeta("all"),
      petunjuk: "Buka peta tempat tidur",
    },
    {
      kunci: "dirawat",
      label: "Pasien dirawat",
      ikon: Users,
      nada: "sky",
      nilai: dirawat,
      ket: masukHariIni > 0 ? <>{masukHariIni} masuk hari ini</> : "Belum ada admisi hari ini",
      aksi: () => aksi.saringCensus("Aktif"),
      petunjuk: "Tampilkan pasien yang sedang dirawat",
    },
    {
      kunci: "order",
      label: "Order menunggu",
      ikon: Inbox,
      nada: "amber",
      sorot: order > 0,
      nilai: order,
      ket: order > 0 ? "Perlu diterima bangsal" : "Tidak ada order baru",
      aksi: aksi.lihatOrder,
      petunjuk: "Lihat order masuk",
    },
    {
      kunci: "tersedia",
      label: "Tempat tidur tersedia",
      ikon: BedDouble,
      nada: "emerald",
      nilai: beds ? beds.available : "—",
      ket: beds ? <>dari {beds.active} aktif{beds.reserved > 0 && <> · {beds.reserved} dipesan</>}</> : "Belum dimuat",
      aksi: () => aksi.bukaPeta("available"),
      petunjuk: "Buka peta tempat tidur tersedia",
    },
    {
      kunci: "pulang",
      label: "Pulang hari ini",
      ikon: LogOut,
      nada: "slate",
      nilai: pulangHariIni,
      ket: pulangHariIni > 0 ? "Kunjungan diselesaikan hari ini" : "Belum ada yang pulang",
      aksi: () => aksi.saringCensus("Pulang Hari Ini"),
      petunjuk: "Tampilkan pasien pulang hari ini",
    },
  ];

  return (
    <section aria-labelledby="ringkasan-ri" className="@container">
      <h2 id="ringkasan-ri" className="sr-only">Ringkasan rawat inap</h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {ubin.map((u) => (
          <li key={u.kunci} className={cn(u.utama && "col-span-2 @2xl:col-span-1")}>
            {siap ? <IsiUbin u={u} /> : <Skeleton className="h-24 rounded-xl bg-white" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function IsiUbin({ u }: { u: Ubin }) {
  const Ikon = u.ikon;
  return (
    <button
      type="button"
      onClick={u.aksi}
      title={u.petunjuk}
      className={cn(
        "group block h-full w-full rounded-xl bg-white p-3 text-left shadow-xs transition-colors outline-none",
        "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-500/60",
        u.utama && "ring-1 ring-emerald-200/70 ring-inset",
        u.sorot && "bg-amber-50 ring-1 ring-amber-300/80 ring-inset hover:bg-amber-100/60",
      )}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", IKON_NADA[u.nada])}>
          <Ikon className="size-3.5" />
        </span>
        <span className={cn("truncate text-[11px] font-medium", u.sorot ? "text-amber-900" : "text-muted-foreground")}>{u.label}</span>
        {u.sorot && (
          <span aria-hidden="true" className="relative ml-auto flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
          </span>
        )}
      </span>
      <span className={cn("mt-2 block truncate text-xl leading-tight font-semibold tracking-tight tabular-nums", u.sorot && "text-amber-900")}>
        {u.nilai}
      </span>
      <span className={cn("mt-0.5 block truncate text-[11px] tabular-nums", u.sorot ? "text-amber-800" : "text-muted-foreground")}>{u.ket}</span>
      {u.bawah}
    </button>
  );
}
