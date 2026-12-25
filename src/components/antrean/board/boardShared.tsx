"use client";

import { useEffect, useState } from "react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { CaraBayar, JenisPasien, StatusAntrean, SumberAntrean } from "@/lib/schemas/antrean/nilai";
import type { SaringJenisPasien } from "@/lib/schemas/antrean/sesiLoket";
import { localYmd } from "@/lib/time/localTime";

export const PEMICU_SELECT =
  "h-8 w-full rounded-lg border-0 bg-slate-100 px-2.5 text-xs shadow-none focus-visible:bg-white focus-visible:ring-ring/40";
export const ITEM_SELECT = "text-xs";

export const JENIS_SESI: Record<SaringJenisPasien, string> = {
  Semua: "Semua pasien",
  Baru: "Pasien baru",
  Lama: "Pasien lama",
};

export const SUMBER_LABEL: Record<SumberAntrean, string> = {
  Onsite: "Kiosk APM",
  Loket: "Loket",
  MJKN: "Mobile JKN",
  Website: "Website",
};

const STATUS: Record<StatusAntrean, { label: string; tone: BadgeTone }> = {
  Booked: { label: "Belum check-in", tone: "slate" },
  MenungguAdmisi: { label: "Menunggu admisi", tone: "amber" },
  DipanggilAdmisi: { label: "Dipanggil", tone: "blue" },
  DilayaniAdmisi: { label: "Dilayani admisi", tone: "cyan" },
  MenungguPoli: { label: "Menunggu poli", tone: "sky" },
  DipanggilPoli: { label: "Dipanggil poli", tone: "blue" },
  DilayaniPoli: { label: "Dilayani poli", tone: "teal" },
  MenungguFarmasi: { label: "Menunggu farmasi", tone: "amber" },
  DipanggilFarmasi: { label: "Dipanggil farmasi", tone: "blue" },
  DilayaniFarmasi: { label: "Obat disiapkan", tone: "teal" },
  Selesai: { label: "Selesai", tone: "emerald" },
  TidakHadir: { label: "Tidak hadir", tone: "rose" },
  Batal: { label: "Batal", tone: "rose" },
};

export function StatusBadge({ status }: { status: StatusAntrean }) {
  const { label, tone } = STATUS[status];
  return (
    <BadgeNada tone={tone} titik>
      {label}
    </BadgeNada>
  );
}

export function JenisBadge({ jenis }: { jenis: JenisPasien }) {
  return <BadgeNada tone={jenis === "Baru" ? "cyan" : "slate"}>{JENIS_SESI[jenis]}</BadgeNada>;
}

export function BayarBadge({ caraBayar }: { caraBayar: CaraBayar }) {
  return <BadgeNada tone={caraBayar === "BPJS" ? "emerald" : "slate"}>{caraBayar}</BadgeNada>;
}

export const MAKS_HARI = 2;

export interface HariPapan {
  tanggal: string;
  ini: boolean;
  sebutan: string;
}

export const hariPapan = (tanggal: string, hariIni: string): HariPapan =>
  tanggal === hariIni ? { tanggal, ini: true, sebutan: "hari ini" } : { tanggal, ini: false, sebutan: teksTanggal(tanggal) };

export function useSekarang(intervalMs = 30_000): number {
  const [sekarang, setSekarang] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setSekarang(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return sekarang;
}

export function fmtDurasi(menit: number): string {
  if (menit < 1) return "< 1 mnt";
  if (menit < 60) return `${menit} mnt`;
  const sisa = menit % 60;
  return [`${Math.floor(menit / 60)} j`, sisa > 0 && `${sisa} mnt`].filter(Boolean).join(" ");
}

export const NADA_TUNGGU = { slate: "text-foreground", amber: "text-amber-800", rose: "text-rose-800" } as const;

export function nadaTunggu(menit: number): keyof typeof NADA_TUNGGU {
  if (menit >= 60) return "rose";
  return menit >= 30 ? "amber" : "slate";
}

export function fmtJam(waktu: string | number | null | undefined): string {
  if (!waktu) return "—";
  return new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

export function tanggalPesan({ createdAt, tanggal }: Pick<AntreanDTO, "createdAt" | "tanggal">): string | null {
  if (localYmd(createdAt) === tanggal) return null;
  return new Date(createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}
