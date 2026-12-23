import { AlertTriangle, Check, Clock3, Loader, Minus, PauseCircle, TimerOff, type LucideIcon } from "lucide-react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { keadaanTask, type KeadaanTask } from "@/lib/antrean/monitoring/monitoring";
import type { TaskDTO } from "@/lib/schemas/antrean/antrean";

interface TampilanKirim {
  label: string;
  nada: BadgeTone;
  ikon: LucideIcon;
  bulat: string;
}

const BULAT_AMBER = "bg-amber-100 text-amber-900 ring-1 ring-amber-500";
const BULAT_ROSE = "bg-rose-600 text-white";
const BULAT_NETRAL = "bg-slate-200 text-slate-700";

export const KIRIM: Record<KeadaanTask, TampilanKirim> = {
  menunggu: { label: "Antre kirim", nada: "amber", ikon: Clock3, bulat: BULAT_AMBER },
  diproses: { label: "Sedang dikirim", nada: "amber", ikon: Loader, bulat: BULAT_AMBER },
  terkirim: { label: "Terkirim", nada: "emerald", ikon: Check, bulat: "bg-emerald-600 text-white" },
  gagal: { label: "Gagal kirim", nada: "rose", ikon: AlertTriangle, bulat: BULAT_ROSE },
  koreksiDitolak: { label: "Koreksi belum diterima", nada: "rose", ikon: TimerOff, bulat: BULAT_ROSE },
  tertahan: { label: "Menunggu poli dan dokter", nada: "slate", ikon: PauseCircle, bulat: BULAT_NETRAL },
  dilewati: { label: "Tidak dikirim", nada: "slate", ikon: Minus, bulat: BULAT_NETRAL },
};

export function KirimBadge({ task }: { task: Pick<TaskDTO, "kirim" | "galat"> }) {
  const { label, nada, ikon: Ikon } = KIRIM[keadaanTask(task)];
  return (
    <BadgeNada tone={nada}>
      <Ikon className="size-3" aria-hidden="true" />
      {label}
    </BadgeNada>
  );
}
