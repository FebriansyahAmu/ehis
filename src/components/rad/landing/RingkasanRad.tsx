"use client";

// Ringkasan landing Radiologi — 5 ubin. Tiap ubin = SATU aksi yang menyetel saringan Worklist (tekan
// lagi untuk melepas); `aria-pressed` + cincin menandai ubin yang sedang dipakai. Sorotan hanya muncul
// saat butuh perhatian: order belum diterima (amber) dan order lewat target waktu (rose). Kolom
// mengikuti lebar wadah (container query). Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import { CheckCircle2, FilePenLine, Inbox, ScanLine, Timer, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { fmtMenit, type RingkasanRad as Ringkasan } from "./radLanding";

export type TujuanRingkasan = "belum" | "periksa" | "ekspertise" | "lewat" | "selesai";

const SOROT = {
  amber: { kartu: "bg-amber-50 ring-amber-300/80 hover:bg-amber-100/60", teks: "text-amber-900", ket: "text-amber-800" },
  rose: { kartu: "bg-rose-50 ring-rose-300/80 hover:bg-rose-100/60", teks: "text-rose-900", ket: "text-rose-800" },
} as const;

interface Ubin {
  kunci: TujuanRingkasan;
  label: string;
  ikon: LucideIcon;
  /** Kelas warna kotak ikon. */
  nada: string;
  nilai: number;
  ket: ReactNode;
  sorot?: keyof typeof SOROT;
}

export function RingkasanRad({
  siap, r, aktif, onPilih,
}: {
  siap: boolean;
  r: Ringkasan;
  aktif: TujuanRingkasan | null;
  onPilih: (t: TujuanRingkasan) => void;
}) {
  const ubin: Ubin[] = [
    {
      kunci: "belum",
      label: "Belum diterima",
      ikon: Inbox,
      nada: "bg-amber-100 text-amber-700",
      sorot: r.belum > 0 ? "amber" : undefined,
      nilai: r.belum,
      ket: r.belum === 0 ? "Tidak ada order baru" : r.belumCito > 0 ? `${r.belumCito} order CITO` : "Order IGD/RI menunggu diterima",
    },
    {
      kunci: "periksa",
      label: "Siap diperiksa",
      ikon: ScanLine,
      nada: "bg-sky-100 text-sky-700",
      nilai: r.periksa,
      ket: r.periksaCito > 0 ? `${r.periksaCito} order CITO` : "Pasien menunggu pengambilan gambar",
    },
    {
      kunci: "ekspertise",
      label: "Menunggu ekspertise",
      ikon: FilePenLine,
      nada: "bg-teal-100 text-teal-700",
      nilai: r.ekspertise,
      ket: r.ekspertiseDraf > 0 ? `${r.ekspertiseDraf} masih draf` : "Dibaca radiolog, lalu dirilis",
    },
    {
      kunci: "lewat",
      label: "Lewat target waktu",
      ikon: Timer,
      nada: "bg-rose-100 text-rose-700",
      sorot: r.lewat > 0 ? "rose" : undefined,
      nilai: r.lewat,
      ket: r.dekat > 0 ? `${r.dekat} mendekati target` : r.lewat > 0 ? "Segera tangani" : "Semua dalam target",
    },
    {
      kunci: "selesai",
      label: "Dirilis hari ini",
      ikon: CheckCircle2,
      nada: "bg-emerald-100 text-emerald-700",
      nilai: r.selesaiHariIni,
      ket: r.tepatPct === null
        ? "Belum ada laporan dirilis"
        : <>{r.tepatPct}% tepat waktu{r.medianMenit !== null && <> · median {fmtMenit(r.medianMenit)}</>}</>,
    },
  ];

  return (
    <section aria-labelledby="ringkasan-rad" className="@container">
      <h2 id="ringkasan-rad" className="sr-only">Ringkasan Radiologi</h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {ubin.map((u, i) => (
          <li key={u.kunci} className={cn(i === ubin.length - 1 && "col-span-2 @2xl:col-span-1")}>
            {siap
              ? <IsiUbin u={u} aktif={aktif === u.kunci} onPilih={onPilih} />
              : <Skeleton className="h-[5.25rem] rounded-xl bg-white" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function IsiUbin({ u, aktif, onPilih }: { u: Ubin; aktif: boolean; onPilih: (t: TujuanRingkasan) => void }) {
  const Ikon = u.ikon;
  const s = u.sorot ? SOROT[u.sorot] : null;
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={() => onPilih(u.kunci)}
      className={cn(
        "block h-full w-full rounded-xl p-3 text-left shadow-xs ring-1 ring-inset transition-[background-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring",
        s ? s.kartu : "bg-white ring-transparent hover:bg-slate-50",
        aktif && "ring-2 ring-teal-600",
      )}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", u.nada)}>
          <Ikon className="size-3.5" />
        </span>
        <span className={cn("truncate text-[11px] font-medium", s ? s.teks : "text-muted-foreground")}>{u.label}</span>
      </span>
      <span className={cn("mt-2 block text-xl leading-tight font-semibold tracking-tight tabular-nums", s?.teks)}>{u.nilai}</span>
      <span className={cn("mt-0.5 block truncate text-[11px] tabular-nums", s ? s.ket : "text-muted-foreground")}>{u.ket}</span>
    </button>
  );
}
