"use client";

// Ringkasan status kirim: kepatuhan (task) + tiga ubin antrean yang sekaligus menjadi saringan daftar
// (tekan sekali = saring, tekan lagi = lepas).

import { AlertTriangle, CheckCheck, Clock3, type LucideIcon } from "lucide-react";
import { Meter } from "@/components/bpjs/shared/vclaimUi";
import type { KeadaanKirim, RingkasanMonitor } from "@/lib/antrean/monitorTask";
import { cn } from "@/lib/ui/utils";

export type SaringKirim = Exclude<KeadaanKirim, "kosong"> | "semua";

const UBIN: { kunci: Exclude<SaringKirim, "semua">; label: string; ikon: LucideIcon; nada: string; ket: (r: RingkasanMonitor) => string }[] = [
  { kunci: "gagal", label: "Ada yang gagal", ikon: AlertTriangle, nada: "bg-rose-50 text-rose-900 aria-pressed:ring-rose-600", ket: (r) => `${r.task.gagal} task perlu dikirim ulang` },
  { kunci: "pending", label: "Antre kirim", ikon: Clock3, nada: "bg-amber-50 text-amber-900 aria-pressed:ring-amber-600", ket: (r) => `${r.task.pending} task belum diterima BPJS` },
  { kunci: "lengkap", label: "Semua terkirim", ikon: CheckCheck, nada: "bg-emerald-50 text-emerald-900 aria-pressed:ring-emerald-600", ket: () => "tidak perlu tindakan" },
];

export function RingkasanKirim({ data, saring, onSaring }: { data: RingkasanMonitor; saring: SaringKirim; onSaring: (s: SaringKirim) => void }) {
  const { task, antrean, kepatuhan } = data;
  return (
    <section aria-label="Ringkasan kiriman" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-white px-3.5 py-3 shadow-xs">
        <p className="text-[11px] text-muted-foreground">Kepatuhan kirim</p>
        <p className="text-lg/6 font-semibold tabular-nums">{kepatuhan === null ? "Belum ada" : `${kepatuhan}%`}</p>
        <Meter value={task.terkirim} max={Math.max(task.total, 1)} tone={task.gagal > 0 ? "amber" : "emerald"} label="Task yang diterima BPJS" className="my-0.5" />
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {task.terkirim} dari {task.total} task diterima
        </p>
      </div>
      {UBIN.map(({ kunci, label, ikon: Ikon, nada, ket }) => {
        const n = antrean[kunci];
        const aktif = saring === kunci;
        // Ubin kosong dibuat netral agar warna hanya menyorot yang ada isinya.
        const kosong = n === 0;
        return (
          <button
            key={kunci}
            type="button"
            aria-pressed={aktif}
            onClick={() => onSaring(aktif ? "semua" : kunci)}
            className={cn(
              "flex min-w-0 flex-col gap-1 rounded-xl px-3.5 py-3 text-left shadow-xs transition-shadow outline-none",
              "hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:ring-2",
              nada,
              kosong && "bg-white text-foreground",
            )}
          >
            <span className="flex items-center gap-1.5 text-[11px]">
              <Ikon className="size-3.5 shrink-0" aria-hidden="true" />
              {label}
            </span>
            <span className="text-lg/6 font-semibold tabular-nums">
              {n} <span className="text-xs font-normal">antrean</span>
            </span>
            <span className="mt-auto text-[11px] tabular-nums opacity-85">{kosong && kunci !== "lengkap" ? "tidak ada" : ket(data)}</span>
          </button>
        );
      })}
    </section>
  );
}
