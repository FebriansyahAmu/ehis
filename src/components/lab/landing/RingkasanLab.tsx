"use client";

// Ringkasan landing Laboratorium — 5 ubin. Tiap ubin = SATU aksi yang menyetel saringan Worklist.
// Sorotan hanya muncul saat butuh perhatian: order belum diterima (amber) dan order lewat target
// waktu layanan (rose); ubin lain tetap putih agar sorotan bermakna. Kolom mengikuti lebar wadah
// (container query). Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import { CheckCircle2, FileSignature, Inbox, TestTubes, Timer, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { fmtMenit, type RingkasanLab as Ringkasan } from "./labLanding";

type Nada = "sky" | "amber" | "rose" | "emerald" | "teal";
type Sorot = "amber" | "rose";

const IKON_NADA: Record<Nada, string> = {
  sky: "bg-sky-100 text-sky-700",
  amber: "bg-amber-100 text-amber-700",
  rose: "bg-rose-100 text-rose-700",
  emerald: "bg-emerald-100 text-emerald-700",
  teal: "bg-teal-100 text-teal-700",
};

const SOROT: Record<Sorot, { kartu: string; teks: string; ket: string; titik: string; ping: string }> = {
  amber: { kartu: "bg-amber-50 ring-1 ring-amber-300/80 ring-inset hover:bg-amber-100/60", teks: "text-amber-900", ket: "text-amber-800", titik: "bg-amber-500", ping: "bg-amber-400" },
  rose: { kartu: "bg-rose-50 ring-1 ring-rose-300/80 ring-inset hover:bg-rose-100/60", teks: "text-rose-900", ket: "text-rose-800", titik: "bg-rose-600", ping: "bg-rose-400" },
};

export type TujuanRingkasan = "belum" | "hasil" | "validasi" | "lewat" | "selesai";

interface Ubin {
  kunci: TujuanRingkasan;
  label: string;
  ikon: LucideIcon;
  nada: Nada;
  nilai: ReactNode;
  ket: ReactNode;
  petunjuk: string;
  sorot?: Sorot;
}

export function RingkasanLab({
  siap, r, onPilih,
}: {
  siap: boolean;
  r: Ringkasan;
  onPilih: (t: TujuanRingkasan) => void;
}) {
  const ubin: Ubin[] = [
    {
      kunci: "belum",
      label: "Belum diterima",
      ikon: Inbox,
      nada: "amber",
      sorot: r.belum > 0 ? "amber" : undefined,
      nilai: r.belum,
      ket: r.belum === 0 ? "Tidak ada order baru" : r.belumCito > 0 ? <>{r.belumCito} order CITO</> : "Order IGD/RI menunggu diterima",
      petunjuk: "Tampilkan order yang belum diterima",
    },
    {
      kunci: "hasil",
      label: "Entry hasil",
      ikon: TestTubes,
      nada: "sky",
      nilai: r.hasil,
      ket: r.hasilCito > 0 ? <>{r.hasilCito} order CITO</> : "Sampel diterima, hasil belum diisi",
      petunjuk: "Tampilkan order yang menunggu entry hasil",
    },
    {
      kunci: "validasi",
      label: "Menunggu validasi",
      ikon: FileSignature,
      nada: "teal",
      nilai: r.validasi,
      ket: r.validasiKritis > 0 ? <>{r.validasiKritis} berisi nilai kritis</> : "Verifikasi SpPK sebelum rilis",
      petunjuk: "Tampilkan hasil yang menunggu validasi",
    },
    {
      kunci: "lewat",
      label: "Lewat target waktu",
      ikon: Timer,
      nada: "rose",
      sorot: r.lewat > 0 ? "rose" : undefined,
      nilai: r.lewat,
      ket: r.dekat > 0 ? <>{r.dekat} mendekati target</> : r.lewat > 0 ? "Segera tangani" : "Semua dalam target",
      petunjuk: "Tampilkan order berjalan yang melewati target waktu layanan",
    },
    {
      kunci: "selesai",
      label: "Dirilis hari ini",
      ikon: CheckCircle2,
      nada: "emerald",
      nilai: r.selesaiHariIni,
      ket: r.tepatPct === null
        ? "Belum ada hasil dirilis"
        : <>{r.tepatPct}% tepat waktu{r.medianMenit !== null && <> · median {fmtMenit(r.medianMenit)}</>}</>,
      petunjuk: "Tampilkan hasil yang sudah dirilis",
    },
  ];

  return (
    <section aria-labelledby="ringkasan-lab" className="@container">
      <h2 id="ringkasan-lab" className="sr-only">Ringkasan Laboratorium</h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {ubin.map((u, i) => (
          <li key={u.kunci} className={cn(i === ubin.length - 1 && "col-span-2 @2xl:col-span-1")}>
            {siap ? <IsiUbin u={u} onPilih={onPilih} /> : <Skeleton className="h-[5.25rem] rounded-xl bg-white" />}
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
    </button>
  );
}
