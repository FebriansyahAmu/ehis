import { AlertTriangle, CheckCheck, Clock3, PauseCircle, type LucideIcon } from "lucide-react";
import { Meter } from "@/components/bpjs/shared/vclaimUi";
import type { KeadaanKirim, RingkasanMonitor } from "@/lib/antrean/monitoring/monitoring";
import { cn } from "@/lib/ui/utils";

export type SaringKirim = Exclude<KeadaanKirim, "dilewati"> | "semua";

interface Ubin {
  kunci: Exclude<SaringKirim, "semua">;
  label: string;
  ikon: LucideIcon;
  nada: string;
  ket: (data: RingkasanMonitor) => string;
}

const UBIN: readonly Ubin[] = [
  {
    kunci: "gagal",
    label: "Perlu dikirim ulang",
    ikon: AlertTriangle,
    nada: "bg-rose-50 text-rose-900 aria-pressed:ring-rose-600",
    ket: ({ perluUlang }) => `${perluUlang} task belum diterima BPJS`,
  },
  {
    kunci: "antre",
    label: "Antre kirim",
    ikon: Clock3,
    nada: "bg-amber-50 text-amber-900 aria-pressed:ring-amber-600",
    ket: ({ task }) => `${task.menunggu + task.diproses} task dikirim otomatis`,
  },
  {
    kunci: "tertahan",
    label: "Menunggu data",
    ikon: PauseCircle,
    nada: "bg-slate-100 text-slate-800 aria-pressed:ring-slate-500",
    ket: () => "poli, dokter, atau kode poli BPJS belum diisi",
  },
  {
    kunci: "lengkap",
    label: "Semua terkirim",
    ikon: CheckCheck,
    nada: "bg-emerald-50 text-emerald-900 aria-pressed:ring-emerald-600",
    ket: () => "tidak perlu tindakan",
  },
];

export function RingkasanKirim({
  data,
  saring,
  onSaring,
}: {
  data: RingkasanMonitor;
  saring: SaringKirim;
  onSaring: (saring: SaringKirim) => void;
}) {
  const { task, wajib, diterima, perluUlang, antrean, kepatuhan } = data;
  return (
    <section aria-label="Ringkasan kiriman" className="grid grid-cols-2 gap-2 lg:grid-cols-5">
      <div className="col-span-2 flex min-w-0 flex-col gap-1 rounded-xl bg-white px-3.5 py-3 shadow-xs lg:col-span-1">
        <p className="text-[11px] text-muted-foreground">Kepatuhan kirim</p>
        <p className="text-lg/6 font-semibold tabular-nums">{kepatuhan === null ? "Belum ada" : `${kepatuhan}%`}</p>
        <Meter
          value={diterima}
          max={Math.max(wajib, 1)}
          tone={perluUlang > 0 ? "amber" : "emerald"}
          label="Task yang diterima BPJS"
          className="my-0.5"
        />
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {diterima} dari {wajib} task diterima
        </p>
        {task.koreksiDitolak > 0 && (
          <p className="text-[11px] text-rose-800 tabular-nums">{task.koreksiDitolak} koreksi waktu belum diterima</p>
        )}
      </div>
      {UBIN.map(({ kunci, label, ikon: Ikon, nada, ket }) => {
        const jumlah = antrean[kunci];
        const aktif = saring === kunci;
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
              jumlah === 0 && "bg-white text-foreground",
            )}
          >
            <span className="flex items-center gap-1.5 text-[11px]">
              <Ikon className="size-3.5 shrink-0" aria-hidden="true" />
              {label}
            </span>
            <span className="text-lg/6 font-semibold tabular-nums">
              {jumlah} <span className="text-xs font-normal">antrean</span>
            </span>
            <span className="mt-auto text-[11px] tabular-nums opacity-85">{jumlah === 0 ? "tidak ada" : ket(data)}</span>
          </button>
        );
      })}
    </section>
  );
}
