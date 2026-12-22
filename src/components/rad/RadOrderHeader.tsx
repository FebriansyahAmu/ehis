"use client";

// Kepala detail order: identitas pasien, dokter pengirim, No. ACSN, waktu layanan, dan kemajuan langkah.

import type { MouseEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft, User, MapPin, Stethoscope,
  Hash, Clock, CheckCircle2, Circle, AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import AcsnChip from "@/components/shared/rad/AcsnChip";
import { fmtMenit, labelModalitas, menitLayanan, statusTat } from "./landing/radLanding";
import { useKini } from "./detail/useKini";
import { STATUS_RAD, statusTampil, sudahTerbit, type DetailRad } from "./detail/radDetail";

// ── Tampilan ────────────────────────────────────────────

const MODALITAS_CLS: Record<string, string> = {
  XR: "bg-slate-100 text-slate-700", US: "bg-sky-100 text-sky-700", CT: "bg-teal-100 text-teal-700",
  MR: "bg-emerald-100 text-emerald-700", RF: "bg-amber-100 text-amber-700", MG: "bg-rose-100 text-rose-700",
  DXA: "bg-orange-100 text-orange-700",
};
const URGENSI_CLS = {
  CITO: "bg-rose-500 text-white", Segera: "bg-amber-500 text-white", Rutin: "bg-slate-200 text-slate-700",
} as const;

const jam = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "—";

// ── Timeline — 3 langkah: Verifikasi → Akuisisi (opsional) → Expertise & Validasi ──

const STEP_COUNT = 3;

/** Langkah yang sudah dilalui (0–3), dari data tersimpan. */
function langkahKini({ order, akuisisi }: DetailRad): number {
  if (sudahTerbit(order.status)) return 3;
  if (!order.verifikasi) return 0;
  return akuisisi ? 2 : 1;
}

// ── TAT display ───────────────────────────────────────────

function TATDisplay({ detail: { item } }: { detail: DetailRad }) {
  const kini = useKini();
  const menit = menitLayanan(item, kini);
  const status = statusTat(item, kini);
  if (menit === null || status === null) return null;

  const cfg = {
    aman:  { cls: "text-emerald-700 bg-emerald-50 border-emerald-200", label: "Dalam Target" },
    dekat: { cls: "text-amber-700 bg-amber-50 border-amber-200",       label: "Mendekati Batas" },
    lewat: { cls: "text-rose-700 bg-rose-50 border-rose-200",          label: "Melebihi Target" },
  }[status];

  return (
    <div className={cn("flex items-center gap-2 rounded-xl border px-3 py-2", cfg.cls)}>
      <Clock size={13} aria-hidden="true" />
      <div>
        <p className="text-[11px] font-bold tabular-nums">{fmtMenit(menit)} / {fmtMenit(item.targetMenit)} {cfg.label}</p>
        <p className="text-[10px] opacity-70">TAT {item.prioritas}</p>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────

export default function RadOrderHeader({ detail, onKeluar }: {
  detail: DetailRad;
  /** Penjaga isian belum disimpan — boleh membatalkan navigasi. */
  onKeluar: (e: MouseEvent) => void;
}) {
  const { order, item, akuisisi } = detail;
  const status    = statusTampil(order.status);
  const statusCfg = STATUS_RAD[status];
  const curStep   = langkahKini(detail);
  const selesai   = curStep === STEP_COUNT;
  const ditolak   = status === "ditolak";
  const steps = [
    { label: "Verifikasi",           at: order.verifikasi?.at },
    { label: "Akuisisi",             at: akuisisi?.mulaiAt ?? akuisisi?.createdAt },
    { label: "Expertise & Validasi", at: order.hasil?.validatedAt },
  ];

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 pt-3 pb-2">
        <Link
          href="/ehis-care/radiologi"
          onClick={onKeluar}
          aria-label="Kembali ke Radiologi"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50"
        >
          <ArrowLeft size={15} />
        </Link>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Radiologi</span>
          <span className="text-slate-200">/</span>
          <span className="truncate text-sm font-bold text-slate-900">{order.noOrder}</span>
        </div>

        {/* Badges */}
        <div className="flex items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", URGENSI_CLS[item.prioritas])}>
            {item.prioritas}
          </span>
          {item.modalitas.map((m) => (
            <span key={m} className={cn("rounded-lg px-2 py-1 text-[11px] font-semibold", MODALITAS_CLS[m] ?? "bg-slate-100 text-slate-700")}>
              {labelModalitas(m)}
            </span>
          ))}
          <span className={cn("flex items-center gap-1.5 rounded-xl px-2.5 py-1", statusCfg.badge)}>
            <span className={cn("h-1.5 w-1.5 rounded-full", statusCfg.dot)} />
            <span className="text-[11px] font-semibold">{statusCfg.label}</span>
          </span>
        </div>
      </div>

      {/* Patient + Order info */}
      <div className="grid grid-cols-2 gap-3 px-4 pb-2 sm:grid-cols-4">
        <div className="flex items-center gap-2">
          <User size={12} className="shrink-0 text-slate-400" />
          <div>
            <p className="text-xs font-bold text-slate-900">{order.namaPasien}</p>
            <p className="text-[10px] text-slate-400">{item.usia !== null && `${item.usia}th · `}{order.gender === "L" ? "Laki-laki" : "Perempuan"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Hash size={12} className="shrink-0 text-slate-400" />
          <div>
            <p className="text-xs font-semibold text-slate-700">{order.noRM}</p>
            <p className="text-[10px] text-slate-400">No. Rekam Medis</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Stethoscope size={12} className="shrink-0 text-slate-400" />
          <div>
            <p className="text-xs font-semibold text-slate-700 truncate">{order.penulis}</p>
            <p className="text-[10px] text-slate-400">Dokter Pengirim</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <MapPin size={12} className="shrink-0 text-slate-400" />
          <div>
            <p className="text-xs font-semibold text-slate-700">{order.unit}</p>
            <p className="text-[10px] text-slate-400">Unit Asal</p>
          </div>
        </div>
      </div>

      {/* Accession Number per pemeriksaan — diketik di modalitas agar studi DICOM tertaut ke order (SatuSehat) */}
      {order.items.some((it) => it.acsn) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pb-2">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Accession No.</span>
          {order.items.map((it) => (
            <span key={it.id} className="inline-flex items-center gap-1.5">
              <AcsnChip acsn={it.acsn} pemeriksaan={it.nama} />
              {order.items.length > 1 && <span className="text-[10px] text-slate-500">{it.nama}</span>}
            </span>
          ))}
          <span className="text-[10px] text-slate-400">Masukkan ke modalitas agar gambar tertaut ke order</span>
        </div>
      )}

      {/* TAT + Progress bar */}
      <div className="flex items-center gap-3 px-4 pb-3">
        <TATDisplay detail={detail} />

        <div className="flex flex-1 items-center gap-2">
          <AlertTriangle size={11} className={cn(
            "shrink-0",
            ditolak ? "text-rose-500" : "text-slate-300",
          )} />
          <div className="flex-1">
            <div className="relative h-1.5 overflow-hidden rounded-full bg-slate-100">
              <motion.div
                className={cn("absolute inset-y-0 left-0 rounded-full",
                  selesai                    ? "bg-emerald-500" :
                  ditolak                    ? "bg-rose-400"    :
                  item.prioritas === "CITO"  ? "bg-rose-500"    : "bg-teal-500",
                )}
                initial={{ width: 0 }}
                animate={{ width: `${curStep / STEP_COUNT * 100}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
            <p className="mt-0.5 text-[10px] text-slate-400">
              Langkah {curStep} / {STEP_COUNT}
            </p>
          </div>
        </div>
      </div>

      {/* TAT Timeline */}
      <div className="overflow-x-auto border-t border-slate-100 bg-slate-50/60 px-4 py-2">
        <div className="flex min-w-max items-start gap-0">
          {steps.map((s, i) => {
            const isDone = curStep > i;
            const isCur  = curStep === i && !ditolak;

            return (
              <div key={s.label} className="flex items-center">
                <div className="flex flex-col items-center gap-1">
                  <div className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full",
                    isDone    ? "bg-teal-600 text-white" :
                    isCur     ? "bg-teal-100 ring-2 ring-teal-400 text-teal-700" :
                    "bg-slate-200 text-slate-400",
                  )}>
                    {isDone
                      ? <CheckCircle2 size={11} />
                      : isCur
                      ? <Circle size={7} className="fill-teal-500" />
                      : <Circle size={7} />
                    }
                  </div>
                  <p className={cn(
                    "text-center text-[9px] font-semibold leading-none",
                    isDone ? "text-teal-700" : isCur ? "text-teal-600" : "text-slate-400",
                  )}>
                    {s.label}
                  </p>
                  <p className="text-[9px] text-slate-400">{jam(s.at)}</p>
                </div>
                {i < steps.length - 1 && (
                  <div className={cn("mx-1 h-px w-8 transition-colors", isDone ? "bg-teal-400" : "bg-slate-200")} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </header>
  );
}
