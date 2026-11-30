"use client";

// Empat angka ringkasan Beranda Inventory. Tiap ubin = SATU tujuan (tautan yang membungkus seluruh
// ubin) ke halaman yang merinci angkanya; bila pengguna tak berizin membuka tujuan, ubin tampil
// sebagai teks biasa. Nilai stok = ubin utama. Jumlah kolom mengikuti lebar wadah (container query).
// Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Boxes, CalendarClock, Wallet, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import type { InvBerandaDTO } from "@/lib/api/inventory/dashboard";
import { angka, rp, rpRingkas } from "./berandaShared";

type Nada = "emerald" | "rose" | "amber" | "slate";

const IKON_NADA: Record<Nada, string> = {
  emerald: "bg-emerald-100 text-emerald-700",
  rose: "bg-rose-100 text-rose-700",
  amber: "bg-amber-100 text-amber-700",
  slate: "bg-slate-100 text-slate-600",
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
  nilaiNada?: string;
}

/** Gabung bagian bernilai > 0 jadi "Habis 2 · Kritis 3"; semua nol → teks cadangan. */
function rincian(bagian: [string, number][], kosong: string): string {
  const ada = bagian.filter(([, n]) => n > 0).map(([l, n]) => `${l} ${angka(n)}`);
  return ada.length > 0 ? ada.join(" · ") : kosong;
}

export default function RingkasanStok({
  siap,
  kpi,
  boleh,
}: {
  siap: boolean;
  kpi: InvBerandaDTO["kpi"] | null;
  boleh: { monitoring: boolean; barang: boolean };
}) {
  const ubin: Ubin[] = [
    {
      kunci: "nilai",
      label: "Nilai stok",
      ikon: Wallet,
      nada: "emerald",
      utama: true,
      nilai: kpi ? rpRingkas(kpi.nilai) : "—",
      ket: kpi ? <>Seluruh lokasi<span className="hidden sm:inline"> · {rp(kpi.nilai)}</span></> : "Belum dimuat",
      href: "/ehis-inventory/monitoring?tampil=nilai",
      boleh: boleh.monitoring,
    },
    {
      kunci: "reorder",
      label: "Perlu pesan ulang",
      ikon: AlertTriangle,
      nada: "rose",
      nilai: kpi ? angka(kpi.reorder) : "—",
      nilaiNada: kpi && kpi.reorderStatus.habis > 0 ? "text-rose-800" : undefined,
      ket: kpi
        ? rincian(
            [
              ["Habis", kpi.reorderStatus.habis],
              ["Kritis", kpi.reorderStatus.kritis],
              ["Rendah", kpi.reorderStatus.rendah],
            ],
            "Semua stok di atas titik pesan ulang",
          )
        : "Belum dimuat",
      href: "/ehis-inventory/monitoring?tampil=pesan",
      boleh: boleh.monitoring,
    },
    {
      kunci: "ed",
      label: "Akan kedaluwarsa",
      ikon: CalendarClock,
      nada: "amber",
      nilai: kpi ? angka(kpi.expiring) : "—",
      nilaiNada: kpi && kpi.expiringRentang.lewat > 0 ? "text-rose-800" : undefined,
      ket: kpi
        ? rincian(
            [
              ["Lewat", kpi.expiringRentang.lewat],
              ["≤ 30 hari", kpi.expiringRentang.d30],
              ["31–90 hari", kpi.expiringRentang.d90],
            ],
            "Tidak ada batch ED ≤ 90 hari",
          )
        : "Belum dimuat",
      href: "/ehis-inventory/monitoring?tampil=ed",
      boleh: boleh.monitoring,
    },
    {
      kunci: "sku",
      label: "Barang tercatat",
      ikon: Boxes,
      nada: "slate",
      nilai: kpi ? angka(kpi.sku) : "—",
      ket: "Obat + BMHP berstok",
      href: "/ehis-inventory/barang",
      boleh: boleh.barang,
    },
  ];

  return (
    <section aria-labelledby="ringkasan-inventory" className="@container">
      <h2 id="ringkasan-inventory" className="sr-only">
        Ringkasan stok
      </h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {ubin.map((u) => (
          <li key={u.kunci} className={cn(u.utama && "col-span-2 @2xl:col-span-1")}>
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
  const dasar = cn("block h-full rounded-xl bg-white p-3 shadow-xs", u.utama && "ring-1 ring-emerald-200/70 ring-inset");

  if (!u.boleh) return <div className={dasar}>{isi}</div>;
  return (
    <Link
      href={u.href}
      className={cn(dasar, "transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600")}
    >
      {isi}
    </Link>
  );
}
