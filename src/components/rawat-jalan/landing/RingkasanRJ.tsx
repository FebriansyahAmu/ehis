"use client";

// Ringkasan landing Rawat Jalan — 5 ubin. Tiap ubin = SATU aksi (tombol) yang membuka tab dan
// saringan yang sesuai. "Menunggu" disorot amber saat ada antrean, "Konsultasi masuk" disorot
// sky saat ada permintaan baru — sisanya permukaan putih agar sorotan tetap berarti.
// Jumlah kolom mengikuti lebar wadah (container query). Komponen shadcn: Skeleton.

import type { ReactNode } from "react";
import { CheckCircle2, Clock, MessageSquare, Stethoscope, Users, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import type { Ringkasan } from "./rjLanding";
import { KomposisiStatus } from "./rjUi";

type Nada = "sky" | "amber" | "emerald" | "slate";

const IKON_NADA: Record<Nada, string> = {
  sky: "bg-sky-100 text-sky-700",
  amber: "bg-amber-100 text-amber-700",
  emerald: "bg-emerald-100 text-emerald-700",
  slate: "bg-slate-100 text-slate-600",
};

const SOROT: Record<"amber" | "sky", { kartu: string; teks: string; ket: string; titik: string; ping: string }> = {
  amber: { kartu: "bg-amber-50 ring-1 ring-amber-300/80 ring-inset hover:bg-amber-100/60", teks: "text-amber-900", ket: "text-amber-800", titik: "bg-amber-500", ping: "bg-amber-400" },
  sky: { kartu: "bg-sky-50 ring-1 ring-sky-300/80 ring-inset hover:bg-sky-100/60", teks: "text-sky-900", ket: "text-sky-800", titik: "bg-sky-500", ping: "bg-sky-400" },
};

export type TujuanRingkasan = "semua" | "antrean" | "dilayani" | "selesai" | "konsultasi";

interface Ubin {
  kunci: TujuanRingkasan;
  label: string;
  ikon: LucideIcon;
  nada: Nada;
  nilai: ReactNode;
  ket: ReactNode;
  petunjuk: string;
  utama?: boolean;
  sorot?: "amber" | "sky";
  bawah?: ReactNode;
}

export function RingkasanRJ({
  siap, r, periodeAktif, konsultasi, onPilih,
}: {
  siap: boolean;
  r: Ringkasan;
  periodeAktif: boolean;
  /** null = gagal dimuat, undefined = bukan dokter penjawab (ubinnya tidak tampil). */
  konsultasi: number | null | undefined;
  onPilih: (t: TujuanRingkasan) => void;
}) {
  const menunggu = r.belumDipanggil + r.dipanggil;
  const ubin: Ubin[] = [
    {
      kunci: "semua",
      label: periodeAktif ? "Kunjungan periode ini" : "Kunjungan hari ini",
      ikon: Users,
      nada: "sky",
      utama: true,
      nilai: r.kunjungan,
      ket: <>{menunggu} menunggu · {r.dilayani} dilayani · {r.selesai} selesai{r.belumHadir > 0 && <> · {r.belumHadir} belum hadir</>}</>,
      bawah: (
        <KomposisiStatus
          className="mt-2"
          seg={[
            { status: "Selesai", n: r.selesai },
            { status: "Dilayani", n: r.dilayani },
            { status: "Dipanggil", n: r.dipanggil },
            { status: "Order_Masuk", n: r.belumDipanggil },
            { status: "Belum_Hadir", n: r.belumHadir },
          ]}
        />
      ),
      petunjuk: "Tampilkan semua kunjungan",
    },
    {
      kunci: "antrean",
      label: "Menunggu",
      ikon: Clock,
      nada: "amber",
      sorot: menunggu > 0 ? "amber" : undefined,
      nilai: menunggu,
      ket: menunggu === 0 ? "Antrean kosong" : r.dipanggil > 0 ? <>{r.dipanggil} sudah dipanggil</> : "Belum ada yang dipanggil",
      petunjuk: "Buka order masuk",
    },
    {
      kunci: "dilayani",
      label: "Sedang dilayani",
      ikon: Stethoscope,
      nada: "sky",
      nilai: r.dilayani,
      ket: r.dilayani > 0 ? "Rekam medis terbuka" : "Belum ada pasien diperiksa",
      petunjuk: "Tampilkan pasien yang sedang dilayani",
    },
    {
      kunci: "selesai",
      label: periodeAktif ? "Selesai" : "Selesai hari ini",
      ikon: CheckCircle2,
      nada: "emerald",
      nilai: r.selesai,
      ket: r.dikembalikan > 0 ? <>{r.dikembalikan} dikembalikan ke admisi</> : "Rekam medis terkunci",
      petunjuk: "Tampilkan kunjungan selesai",
    },
    {
      kunci: "konsultasi",
      label: "Konsultasi masuk",
      ikon: MessageSquare,
      nada: "slate",
      sorot: konsultasi ? "sky" : undefined,
      nilai: konsultasi ?? "—",
      ket: konsultasi === null ? "Tidak dapat dimuat" : konsultasi ? "Menunggu diterima" : "Tidak ada permintaan baru",
      petunjuk: "Buka konsultasi masuk",
    },
  ];

  return (
    <section aria-labelledby="ringkasan-rj" className="@container">
      <h2 id="ringkasan-rj" className="sr-only">Ringkasan rawat jalan</h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {ubin.filter(({ kunci }) => kunci !== "konsultasi" || konsultasi !== undefined).map((u) => (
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
