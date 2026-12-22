"use client";

// Meta status kirim task (nada + ikon, selalu disertai teks) dan pemformat jam/lama Monitoring.

import { AlertTriangle, Check, Clock3, type LucideIcon } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { AntreanStatus, KirimStatus } from "@/lib/antrean/types";

export const KIRIM_META: Record<KirimStatus, { label: string; tone: BadgeTone; ikon: LucideIcon; bulat: string }> = {
  terkirim: { label: "Terkirim", tone: "emerald", ikon: Check, bulat: "bg-emerald-600 text-white" },
  pending: { label: "Antre kirim", tone: "amber", ikon: Clock3, bulat: "bg-amber-100 text-amber-900 ring-1 ring-amber-500" },
  gagal: { label: "Gagal", tone: "rose", ikon: AlertTriangle, bulat: "bg-rose-600 text-white" },
};

export function KirimBadge({ status }: { status: KirimStatus }) {
  const { label, tone, ikon: Ikon } = KIRIM_META[status];
  return (
    <BadgeNada tone={tone}>
      <Ikon className="size-3" aria-hidden="true" />
      {label}
    </BadgeNada>
  );
}

/** Keterangan task yang tidak tercatat: antrean yang sudah berakhir tidak akan melewatinya lagi. */
export function ketTanpaTask(status: AntreanStatus): string {
  return status === "Selesai" || status === "Batal" || status === "TidakHadir" ? "Tidak dilalui" : "Belum terjadi";
}

/** Jam sampai detik, mis. "08.05.30". */
export function fmtJamDetik(ms: number): string {
  return new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** Lama dalam ms → "40 dtk" · "12 mnt" · "1 j 5 mnt". */
export function fmtLama(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} dtk`;
  const menit = Math.round(ms / 60_000);
  if (menit < 60) return `${menit} mnt`;
  const sisa = menit % 60;
  return `${Math.floor(menit / 60)} j${sisa ? ` ${sisa} mnt` : ""}`;
}
