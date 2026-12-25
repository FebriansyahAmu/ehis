"use client";

// Lima angka ringkasan Beranda Billing. Tiap ubin = SATU tujuan (tautan yang membungkus seluruh
// ubin, tanpa kontrol lain di dalamnya) ke halaman yang menjelaskan angkanya; bila pengguna tak
// berizin membuka tujuan, ubin tampil sebagai teks biasa. Sumber yang gagal dimuat → "—".
// Pendapatan hari ini = ubin utama (lebar 2 kolom bila ruang sempit). Jumlah kolom mengikuti
// lebar wadah (container query), bukan viewport — sidebar bisa dilipat.
// Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, Layers, ShieldCheck, TrendingUp, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { rp, rpRingkas, type BillingStats } from "./berandaBillingShared";

type Nada = "emerald" | "rose" | "sky" | "slate" | "teal";

const IKON_NADA: Record<Nada, string> = {
  emerald: "bg-emerald-100 text-emerald-700",
  rose: "bg-rose-100 text-rose-700",
  sky: "bg-sky-100 text-sky-700",
  slate: "bg-slate-100 text-slate-600",
  teal: "bg-teal-100 text-teal-700",
};

interface Ubin {
  kunci: string;
  label: string;
  ikon: LucideIcon;
  nada: Nada;
  nilai: ReactNode;
  ket: ReactNode;
  href: string;
  boleh: boolean;
  utama?: boolean;
  /** Nilai bernada (mis. tertunggak > 0 → rose). */
  nilaiNada?: string;
}

/** Status sumber data per ubin: ok, galat (pesan pendek), atau belum ada. */
export interface SumberUbin {
  tagihan: string | null;
  kas: string | null;
  shift: string | null;
}

export default function RingkasanKpi({
  siap,
  stats,
  galat,
  boleh,
}: {
  siap: boolean;
  stats: BillingStats;
  /** Pesan galat per sumber (null = berhasil). */
  galat: SumberUbin;
  boleh: { tagihan: boolean; kasir: boolean };
}) {
  const { pendapatanHariIni: p, tertunggak: o, penjamin: k, hariIni: t, shiftAktif: s } = stats;

  const ubin: Ubin[] = [
    {
      kunci: "pendapatan",
      label: "Pendapatan hari ini",
      ikon: TrendingUp,
      nada: "emerald",
      utama: true,
      nilai: galat.kas ? "—" : rpRingkas(p.total),
      ket: galat.kas ?? (
        <>
          {p.count} transaksi
          {p.refund > 0 && <> · refund {rpRingkas(p.refund)}</>}
          <span className="hidden sm:inline"> · bersih {rp(p.total)}</span>
        </>
      ),
      href: "/ehis-billing/pembayaran",
      boleh: boleh.kasir,
    },
    {
      kunci: "tertunggak",
      label: "Tertunggak pasien umum",
      ikon: AlertCircle,
      nada: "rose",
      nilai: galat.tagihan ? "—" : o.nilai,
      nilaiNada: !galat.tagihan && o.ada ? "text-rose-800" : undefined,
      ket: galat.tagihan ?? (o.ada ? `${o.jumlah} kunjungan belum lunas` : "Semua tagihan lunas"),
      href: "/ehis-billing/tagihan?status=belum-lunas&penjamin=umum",
      boleh: boleh.tagihan,
    },
    {
      kunci: "penjamin",
      label: "Tagihan penjamin",
      ikon: ShieldCheck,
      nada: "sky",
      nilai: galat.tagihan ? "—" : k.nilai,
      ket: galat.tagihan ?? (k.ada ? `${k.jumlah} kunjungan menunggu klaim` : "Tidak ada yang menunggu"),
      href: "/ehis-billing/tagihan?status=belum-lunas&penjamin=penjamin",
      boleh: boleh.tagihan,
    },
    {
      kunci: "hari-ini",
      label: "Kunjungan hari ini",
      ikon: CalendarDays,
      nada: "slate",
      nilai: galat.tagihan ? "—" : t.jumlah,
      ket: galat.tagihan ?? `Nilai tagihan ${t.nilai}`,
      href: "/ehis-billing/tagihan?periode=hari-ini",
      boleh: boleh.tagihan,
    },
    {
      kunci: "shift",
      label: "Shift kasir buka",
      ikon: Layers,
      nada: "teal",
      nilai: galat.shift ? "—" : s.count,
      ket: galat.shift ?? (s.count > 0 ? `${s.counters} counter melayani` : "Belum ada counter buka"),
      href: "/ehis-billing/pembayaran",
      boleh: boleh.kasir,
    },
  ];

  return (
    <section aria-labelledby="ringkasan-billing" className="@container">
      <h2 id="ringkasan-billing" className="sr-only">
        Ringkasan hari ini
      </h2>
      <ul className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @3xl:grid-cols-5">
        {ubin.map((u) => (
          <li key={u.kunci} className={cn(u.utama && "col-span-2 @lg:col-span-1")}>
            {siap ? <IsiUbin u={u} /> : <Skeleton className="h-23 rounded-xl bg-white" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function IsiUbin({ u }: { u: Ubin }) {
  const Ikon = u.ikon;
  const isi = (
    <>
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", IKON_NADA[u.nada])}>
          <Ikon className="size-3.5" />
        </span>
        <span className="truncate text-[11px] font-medium text-muted-foreground">{u.label}</span>
      </span>
      <span className={cn("mt-2 block truncate text-xl leading-tight font-semibold tracking-tight tabular-nums", u.nilaiNada)}>{u.nilai}</span>
      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground tabular-nums">{u.ket}</span>
    </>
  );

  const dasar = cn(
    "block h-full rounded-xl bg-white p-3 shadow-xs",
    u.utama && "ring-1 ring-emerald-200/70 ring-inset",
  );

  if (!u.boleh) return <div className={dasar}>{isi}</div>;
  return (
    <Link
      href={u.href}
      className={cn(
        dasar,
        "transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
      )}
    >
      {isi}
    </Link>
  );
}
