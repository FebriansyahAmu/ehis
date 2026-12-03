"use client";

import { useId, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, AlertTriangle, Copy, ChevronRight, ChevronDown, Database, WandSparkles, ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { labelTujuan, type ParsedFile, type ValidationSummary } from "./importHelpers";
import type { IcdItem, IcdJenis } from "@/lib/master/icdMock";
import { JENIS_CFG, JENIS_LIST } from "../icdShared";
import AtributImBadges from "../AtributImBadges";
import CatatanJenis, { type DeteksiJenis } from "./CatatanJenis";

interface Props {
  parsed: ParsedFile;
  jenis: IcdJenis;
  summary: ValidationSummary | null;
  deteksi: DeteksiJenis | null;
  onJenisChange: (j: IcdJenis) => void;
}

const angka = (n: number) => n.toLocaleString("id-ID");
const MAKS_CONTOH = 15;

/**
 * Contoh baris pratinjau. Berkas campuran diurutkan per jenis (semua ICD-9 IM lalu ICD-10 IM),
 * jadi 15 baris pertama hanya memperlihatkan satu jenis — ambil merata dari tiap jenis.
 */
function ambilContoh(summary: ValidationSummary): IcdItem[] {
  if (!summary.campuran) return summary.acceptedItems.slice(0, MAKS_CONTOH);
  const jenisAda = JENIS_LIST.filter((j) => (summary.perJenis[j] ?? 0) > 0);
  const kuota = Math.max(1, Math.floor(MAKS_CONTOH / Math.max(1, jenisAda.length)));
  const terisi = new Map<IcdJenis, number>();
  const out: IcdItem[] = [];
  for (const it of summary.acceptedItems) {
    const n = terisi.get(it.jenis) ?? 0;
    if (n >= kuota) continue;
    terisi.set(it.jenis, n + 1);
    out.push(it);
    if (out.length >= kuota * jenisAda.length) break;
  }
  return out;
}

export default function StepPreview({ parsed, jenis, summary, deteksi, onJenisChange }: Props) {
  const idTujuan = useId(); // sebelum return awal (aturan hooks)
  if (!summary) {
    return (
      <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
        Tidak ada data untuk dipreview.
      </p>
    );
  }

  const jnsCfg = JENIS_CFG[jenis];
  // Kolom atribut IM di pratinjau bila berkas membawanya (atau target memang jenis IM).
  const im = summary.bawaAtributIm || jnsCfg.kelompok === "IM";
  const campuran = summary.campuran;
  const contoh = ambilContoh(summary);
  const tujuan = labelTujuan(summary, jenis);
  const jenisTujuan = JENIS_LIST.filter((j) => (summary.perJenis[j] ?? 0) > 0);

  return (
    <div className="flex flex-col gap-4">
      <CatatanJenis deteksi={deteksi} jenis={jenis} onJenisChange={onJenisChange} />

      {/* Summary cards */}
      <section>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
          Ringkasan Validasi
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <SummaryCard
            label="Total Baris"
            value={summary.totalRows}
            icon={Database}
            tone="slate"
          />
          <SummaryCard
            label="Akan Diimport"
            value={summary.validRows}
            icon={CheckCircle2}
            tone="emerald"
          />
          <SummaryCard
            label="Duplikat"
            value={summary.duplicateRows}
            icon={Copy}
            tone="amber"
            hint="Kode berulang di berkas"
          />
          <SummaryCard
            label="Error"
            value={summary.invalidRows}
            icon={AlertTriangle}
            tone="rose"
            hint="Kosong / bentuk kode salah / flag tak dikenal"
          />
        </div>
      </section>

      {/* Target info — berkas campuran: satu baris per katalog tujuan + jumlah kodenya */}
      {campuran && jenisTujuan.length > 0 ? (
        <section aria-labelledby={idTujuan} className="rounded-lg border border-slate-200 bg-white">
          <p id={idTujuan} className="border-b border-slate-100 px-3 py-1.5 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800">Tujuan import</span> · file:{" "}
            <strong className="text-slate-800">{parsed.fileName}</strong>
          </p>
          <ul className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {jenisTujuan.map((j) => {
              const cfg = JENIS_CFG[j];
              return (
                <li key={j} className="flex items-center gap-2 px-3 py-2">
                  <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-md", cfg.bg, cfg.text)}>
                    <cfg.icon size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[11px] font-semibold", cfg.text)}>{cfg.label}</span>
                    <span className="block text-[10.5px] text-slate-500">{cfg.kategori}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold text-slate-900 tabular-nums">{angka(summary.perJenis[j] ?? 0)}</span>
                    <span className="block text-[10px] text-slate-500">kode</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <div className={cn(
          "flex items-center gap-2 rounded-lg border px-3 py-2",
          jnsCfg.bg,
        )}>
          <jnsCfg.icon size={14} className={jnsCfg.text} />
          <p className="text-[11px]">
            <span className={cn("font-semibold", jnsCfg.text)}>{jnsCfg.label}</span>
            <span className="ml-2 text-slate-600">
              · file: <strong className="text-slate-800">{parsed.fileName}</strong>
              {parsed.truncated && (
                <span className="ml-1 text-amber-700">(truncated, hanya {parsed.rows.length} baris di-validasi)</span>
              )}
            </span>
          </p>
        </div>
      )}

      {/* Kode ICD-9 dipulihkan dari format angka Excel */}
      {summary.dipulihkan > 0 && (
        <div className="flex flex-col gap-2 rounded-lg bg-teal-50/70 px-3 py-2.5 ring-1 ring-teal-200 ring-inset">
          <div className="flex items-start gap-2">
            <WandSparkles aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-teal-700" />
            <div className="min-w-0 text-[11px] leading-snug text-teal-950">
              <p className="font-semibold">
                <span className="tabular-nums">{angka(summary.dipulihkan)}</span> kode dipulihkan dari format angka Excel
              </p>
              <p className="mt-0.5 text-teal-900/80">
                Excel menyimpan kode ICD-9 sebagai angka sehingga nol di depan & di belakang koma hilang. Kode disusun
                ulang ke bentuk baku memakai CODE2 dan urutan berkas — periksa contoh di bawah.
              </p>
            </div>
          </div>
          <ul className="flex flex-wrap gap-1.5 pl-5.5" aria-label="Contoh kode yang dipulihkan">
            {summary.contohPulih.map((c, i) => (
              <li
                key={`${c.asli}-${i}`}
                className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10.5px] tabular-nums ring-1 ring-teal-200 ring-inset"
              >
                <span className="text-slate-500 line-through decoration-slate-300">{c.asli}</span>
                <ArrowRight aria-label="menjadi" className="size-3 text-teal-600" />
                <span className="font-semibold text-teal-800">{c.kode}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Errors collapsible */}
      {summary.errors.length > 0 && (
        <CollapsibleList
          title={`${summary.errors.length} Baris dengan Error`}
          tone="rose"
          icon={AlertTriangle}
          defaultOpen
        >
          <ul className="divide-y divide-rose-100">
            {summary.errors.slice(0, 15).map((err) => (
              <li key={err.rowIdx} className="flex items-center gap-2 px-3 py-1.5 text-[11px]">
                <span className="rounded bg-rose-100 px-1.5 py-0 font-mono text-[10px] text-rose-700">
                  baris {err.rowIdx + 2}
                </span>
                <span className="text-slate-700">{err.reason}</span>
              </li>
            ))}
            {summary.errors.length > 15 && (
              <li className="px-3 py-1.5 text-center text-[10.5px] text-slate-500">
                … dan {summary.errors.length - 15} error lainnya
              </li>
            )}
          </ul>
        </CollapsibleList>
      )}

      {/* Duplicates collapsible */}
      {summary.duplicates.length > 0 && (
        <CollapsibleList
          title={`${summary.duplicates.length} Baris Duplikat (akan di-skip)`}
          tone="amber"
          icon={Copy}
          defaultOpen={false}
        >
          <ul className="divide-y divide-amber-100">
            {summary.duplicates.slice(0, 15).map((d) => (
              <li key={d.rowIdx} className="flex items-center gap-2 px-3 py-1.5 text-[11px]">
                <span className="rounded bg-amber-100 px-1.5 py-0 font-mono text-[10px] text-amber-700">
                  baris {d.rowIdx + 2}
                </span>
                <span className="font-mono text-slate-700">{d.kode}</span>
                <span className="text-slate-500">— sudah ada di katalog</span>
              </li>
            ))}
            {summary.duplicates.length > 15 && (
              <li className="px-3 py-1.5 text-center text-[10.5px] text-slate-500">
                … dan {summary.duplicates.length - 15} duplikat lainnya
              </li>
            )}
          </ul>
        </CollapsibleList>
      )}

      {/* Accepted preview */}
      <CollapsibleList
        title={`Preview ${contoh.length} dari ${angka(summary.acceptedItems.length)} Kode yang Akan Diimport${campuran ? " · contoh tiap jenis" : ""}`}
        tone="emerald"
        icon={CheckCircle2}
        defaultOpen
      >
        {summary.acceptedItems.length === 0 ? (
          <p className="px-3 py-3 text-center text-[11px] text-slate-500">
            Tidak ada baris valid untuk di-import. Periksa error/mapping di langkah sebelumnya.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[10.5px]">
              <thead className="bg-emerald-50/50">
                <tr>
                  {campuran && <th className="border-r border-emerald-100 px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">Jenis</th>}
                  <th className="border-r border-emerald-100 px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">Kode</th>
                  {im && <th className="border-r border-emerald-100 px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">CODE2</th>}
                  <th className="border-r border-emerald-100 px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">Display</th>
                  <th className="border-r border-emerald-100 px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">Versi</th>
                  {im ? (
                    <th className="px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">Atribut IM</th>
                  ) : (
                    <>
                      <th className="border-r border-emerald-100 px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">Chapter</th>
                      <th className="px-2 py-1 text-left text-[9px] font-semibold uppercase text-emerald-700">CBG</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-50">
                {contoh.map((item) => (
                  <tr key={item.id} className="hover:bg-emerald-50/30">
                    {campuran && (
                      <td className="border-r border-emerald-50 px-2 py-1">
                        <span className={cn("whitespace-nowrap rounded px-1.5 py-px text-[10px] font-semibold", JENIS_CFG[item.jenis].bg, JENIS_CFG[item.jenis].text)}>
                          {JENIS_CFG[item.jenis].short}
                        </span>
                      </td>
                    )}
                    <td className="border-r border-emerald-50 px-2 py-1 font-mono font-semibold text-slate-800">
                      {item.kode}
                    </td>
                    {im && (
                      <td className="border-r border-emerald-50 px-2 py-1 font-mono text-slate-600">
                        {item.kode2 ?? <span className="text-slate-300">—</span>}
                      </td>
                    )}
                    <td className="border-r border-emerald-50 px-2 py-1 text-slate-700">{item.nama}</td>
                    <td className="border-r border-emerald-50 px-2 py-1 font-mono text-slate-600">{item.version}</td>
                    {im ? (
                      <td className="px-2 py-1">
                        <AtributImBadges item={item} varian="lengkap" />
                      </td>
                    ) : (
                      <>
                        <td className="border-r border-emerald-50 px-2 py-1 text-slate-600">
                          {item.chapter ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-2 py-1 font-mono text-emerald-700">
                          {item.inaCbg ?? <span className="text-slate-300">—</span>}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CollapsibleList>

      {/* Final hint */}
      <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2">
        <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-sky-600" />
        <div className="flex-1 text-[10.5px]">
          <p className="font-semibold text-sky-800">Siap untuk Import</p>
          <p className="mt-0.5 text-sky-700">
            Klik <strong>Import {angka(summary.acceptedItems.length)} kode {tujuan}</strong> di bawah untuk
            menyimpan ke katalog.{" "}
            {campuran
              ? "Tiap jenis disimpan ke katalognya sendiri; kode yang sudah ada di katalog itu dilewati server."
              : `Kode yang sudah ada di katalog ${jnsCfg.short} (kode sama) dilewati server.`}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Summary card ─────────────────────────────────────────

function SummaryCard({
  label, value, icon: Icon, tone, hint,
}: {
  label: string;
  value: number;
  icon: IconComponent;
  tone: "slate" | "emerald" | "amber" | "rose";
  hint?: string;
}) {
  const tones = {
    slate:   { bg: "bg-slate-50",   text: "text-slate-700",   ring: "ring-slate-200",   iconBg: "bg-slate-100" },
    emerald: { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200", iconBg: "bg-emerald-100" },
    amber:   { bg: "bg-amber-50",   text: "text-amber-700",   ring: "ring-amber-200",   iconBg: "bg-amber-100" },
    rose:    { bg: "bg-rose-50",    text: "text-rose-700",    ring: "ring-rose-200",    iconBg: "bg-rose-100" },
  };
  const cfg = tones[tone];
  return (
    <div className={cn("rounded-lg border border-slate-200 px-3 py-2", value > 0 ? cfg.bg : "bg-white")}>
      <div className="flex items-center gap-2">
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", cfg.iconBg, cfg.text)}>
          <Icon size={12} />
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className={cn("text-lg font-black leading-none tabular-nums", value > 0 ? cfg.text : "text-slate-400")}>
            {angka(value)}
          </p>
        </div>
      </div>
      {hint && <p className="mt-1 text-[9.5px] text-slate-500">{hint}</p>}
    </div>
  );
}

// ── Collapsible list ─────────────────────────────────────

function CollapsibleList({
  title, tone, icon: Icon, defaultOpen, children,
}: {
  title: string;
  tone: "rose" | "amber" | "emerald";
  icon: IconComponent;
  defaultOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const tones = {
    rose:    { border: "border-rose-200",    bg: "bg-rose-50/40",    head: "bg-rose-50",    text: "text-rose-800",    icon: "text-rose-600" },
    amber:   { border: "border-amber-200",   bg: "bg-amber-50/40",   head: "bg-amber-50",   text: "text-amber-800",   icon: "text-amber-600" },
    emerald: { border: "border-emerald-200", bg: "bg-emerald-50/40", head: "bg-emerald-50", text: "text-emerald-800", icon: "text-emerald-600" },
  };
  const cfg = tones[tone];
  return (
    <div className={cn("overflow-hidden rounded-lg border", cfg.border, cfg.bg)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:opacity-90",
          cfg.head,
        )}
      >
        <div className="flex items-center gap-2">
          <Icon size={13} className={cfg.icon} />
          <p className={cn("text-[11px] font-bold uppercase tracking-wide", cfg.text)}>{title}</p>
        </div>
        {open ? <ChevronDown size={12} className={cfg.icon} /> : <ChevronRight size={12} className={cfg.icon} />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ overflow: "hidden" }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
