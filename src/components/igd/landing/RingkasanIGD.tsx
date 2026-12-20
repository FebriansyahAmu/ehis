"use client";

// Ringkasan landing IGD — 5 ubin. Tiap ubin = SATU aksi (tombol) yang membuka tab & saringan yang
// sesuai. Sorotan hanya muncul saat butuh perhatian: order menunggu (amber), pasien P1 (rose), bed
// hampir penuh (amber). Ubin lain tetap putih agar sorotan bermakna. Kolom mengikuti lebar wadah
// (container query). Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import { BedDouble, CheckCircle2, HeartPulse, Inbox, Users, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { RESPON_MENIT, type Okupansi, type Ringkasan } from "./igdLanding";
import { KomposisiTriase } from "./igdUi";

type Nada = "sky" | "amber" | "rose" | "emerald" | "slate";
type Sorot = "amber" | "rose";

const IKON_NADA: Record<Nada, string> = {
  sky: "bg-sky-100 text-sky-700",
  amber: "bg-amber-100 text-amber-700",
  rose: "bg-rose-100 text-rose-700",
  emerald: "bg-emerald-100 text-emerald-700",
  slate: "bg-slate-100 text-slate-600",
};

const SOROT: Record<Sorot, { kartu: string; teks: string; ket: string; titik: string; ping: string }> = {
  amber: { kartu: "bg-amber-50 ring-1 ring-amber-300/80 ring-inset hover:bg-amber-100/60", teks: "text-amber-900", ket: "text-amber-800", titik: "bg-amber-500", ping: "bg-amber-400" },
  rose: { kartu: "bg-rose-50 ring-1 ring-rose-300/80 ring-inset hover:bg-rose-100/60", teks: "text-rose-900", ket: "text-rose-800", titik: "bg-rose-600", ping: "bg-rose-400" },
};

export type TujuanRingkasan = "semua" | "order" | "kritis" | "bed" | "selesai";

interface Ubin {
  kunci: TujuanRingkasan;
  label: string;
  ikon: LucideIcon;
  nada: Nada;
  nilai: ReactNode;
  ket: ReactNode;
  petunjuk: string;
  utama?: boolean;
  sorot?: Sorot;
  bawah?: ReactNode;
}

export function RingkasanIGD({
  siap, r, bed, onPilih,
}: {
  siap: boolean;
  r: Ringkasan;
  /** null = ruangan IGD gagal dimuat. */
  bed: Okupansi | null;
  onPilih: (t: TujuanRingkasan) => void;
}) {
  const p1 = r.triase.P1;
  const bedSempit = !!bed && bed.total > 0 && bed.tersedia <= Math.max(1, Math.floor(bed.total * 0.2));
  const ubin: Ubin[] = [
    {
      kunci: "semua",
      label: "Pasien di IGD",
      ikon: Users,
      nada: "sky",
      utama: true,
      nilai: r.diIgd,
      ket: <>{r.order} order · {r.dilayani} ditangani{r.triase.Belum > 0 && <> · {r.triase.Belum} belum ditriase</>}</>,
      bawah: <KomposisiTriase n={r.triase} className="mt-2" />,
      petunjuk: "Tampilkan pasien yang sedang ditangani",
    },
    {
      kunci: "order",
      label: "Order menunggu",
      ikon: Inbox,
      nada: "amber",
      sorot: r.order > 0 ? "amber" : undefined,
      nilai: r.order,
      ket: r.order === 0
        ? "Tidak ada order baru"
        : r.orderLewatRespon > 0
          ? <>{r.orderLewatRespon} menunggu ≥ {RESPON_MENIT} mnt</>
          : r.orderBelumTriase > 0 ? <>{r.orderBelumTriase} belum ditriase</> : "Semua sudah ditriase",
      petunjuk: "Buka order masuk",
    },
    {
      kunci: "kritis",
      label: "Kritis · P1",
      ikon: HeartPulse,
      nada: "rose",
      sorot: p1 > 0 ? "rose" : undefined,
      nilai: p1,
      ket: p1 > 0 ? "Prioritas resusitasi" : "Tidak ada pasien P1",
      petunjuk: "Tampilkan pasien triase P1",
    },
    {
      kunci: "bed",
      label: "Bed tersedia",
      ikon: BedDouble,
      nada: "emerald",
      sorot: bedSempit ? "amber" : undefined,
      nilai: bed ? <>{bed.tersedia}<span className="text-sm font-medium text-slate-400"> / {bed.total - bed.nonaktif}</span></> : "—",
      ket: !bed ? "Ruangan tidak dapat dimuat" : bed.total === 0 ? "Belum ada bed di master" : <>{bed.terisi} terisi{bed.nonaktif > 0 && <> · {bed.nonaktif} nonaktif</>}</>,
      petunjuk: "Buka ruangan dan bed IGD",
    },
    {
      kunci: "selesai",
      label: "Selesai hari ini",
      ikon: CheckCircle2,
      nada: "emerald",
      nilai: r.selesaiHariIni,
      ket: "Rekam medis terkunci",
      petunjuk: "Tampilkan kunjungan selesai",
    },
  ];

  return (
    <section aria-labelledby="ringkasan-igd" className="@container">
      <h2 id="ringkasan-igd" className="sr-only">Ringkasan IGD</h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {ubin.map((u) => (
          <li key={u.kunci} className={cn(u.utama && "col-span-2 @2xl:col-span-1")}>
            {siap ? <IsiUbin u={u} onPilih={onPilih} /> : <Skeleton className="h-24 rounded-xl bg-white" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function IsiUbin({ u, onPilih }: { u: Ubin; onPilih: (t: TujuanRingkasan) => void }) {
  const Ikon = u.ikon;
  const s = u.sorot ? SOROT[u.sorot] : null;
  return (
    <button
      type="button"
      onClick={() => onPilih(u.kunci)}
      title={u.petunjuk}
      className={cn(
        "group block h-full w-full rounded-xl bg-white p-3 text-left shadow-xs transition-colors outline-none",
        "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
        u.utama && !s && "ring-1 ring-sky-200/70 ring-inset",
        s?.kartu,
      )}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", IKON_NADA[u.nada])}>
          <Ikon className="size-3.5" />
        </span>
        <span className={cn("truncate text-[11px] font-medium", s ? s.teks : "text-muted-foreground")}>{u.label}</span>
        {s && (
          <span aria-hidden="true" className="relative ml-auto flex size-2">
            <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden", s.ping)} />
            <span className={cn("relative inline-flex size-2 rounded-full", s.titik)} />
          </span>
        )}
      </span>
      <span className={cn("mt-2 block truncate text-xl leading-tight font-semibold tracking-tight tabular-nums", s?.teks)}>
        {u.nilai}
      </span>
      <span className={cn("mt-0.5 block truncate text-[11px] tabular-nums", s ? s.ket : "text-muted-foreground")}>{u.ket}</span>
      {u.bawah}
    </button>
  );
}
