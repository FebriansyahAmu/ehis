"use client";

// Editor satu PARAMETER (analit) dalam sebuah tes. Tipe hasil Numerik → satuan + rentang
// rujukan (per gender/usia) + nilai kritis + delta; Kualitatif → nilai normal teks. Parent
// (LabParameterTab) mengelola array parameter; komponen ini mem-patch satu parameter.

import { motion } from "framer-motion";
import { Trash2, ChevronUp, ChevronDown, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LabParameterRow } from "@/lib/master/labTestCatalog";
import { RentangRujukan } from "./RentangRujukan";
import SatuanCombobox from "./SatuanCombobox";
import { LoincField } from "@/components/master/shared";

const cellInput =
  "w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 " +
  "placeholder:text-slate-400 outline-none transition hover:border-slate-300 " +
  "focus:border-sky-400 focus:ring-1 focus:ring-sky-100";

interface Props {
  param: LabParameterRow;
  index: number;
  total: number;
  onPatch: (patch: Partial<LabParameterRow>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}

export default function LabParameterEditor({ param, index, total, onPatch, onRemove, onMove }: Props) {
  const numerik = param.tipeHasil === "Numerik";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      {/* Header: urutan + nama + reorder + hapus */}
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-500">
          {index + 1}
        </span>
        <GripVertical size={13} className="hidden shrink-0 text-slate-300 sm:block" />
        <input
          type="text"
          value={param.nama}
          onChange={(e) => onPatch({ nama: e.target.value })}
          placeholder="Nama parameter (mis. Hemoglobin)…"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
        />
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label="Naikkan parameter"
            className="rounded p-1 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="Turunkan parameter"
            className="rounded p-1 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label="Hapus parameter"
            className="rounded p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="space-y-3 p-3">
        {/* Tipe hasil + Satuan */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Tipe Hasil</span>
            <div className="flex gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(["Numerik", "Kualitatif"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onPatch({ tipeHasil: t })}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-semibold transition",
                    param.tipeHasil === t ? "bg-sky-600 text-white shadow-sm" : "text-slate-500 hover:bg-white",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {numerik ? (
            <div className="flex w-40 flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Satuan</span>
              <SatuanCombobox value={param.satuan} onChange={(v) => onPatch({ satuan: v })} />
            </div>
          ) : (
            <label className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Nilai Normal</span>
              <input
                type="text"
                value={param.nilaiNormalText ?? ""}
                onChange={(e) => onPatch({ nilaiNormalText: e.target.value })}
                placeholder='mis. "Negatif", "A / B / AB / O", "< 1/160"'
                className={cn(cellInput, "py-2")}
              />
            </label>
          )}

          <div className="flex min-w-0 basis-full flex-col gap-1 lg:basis-auto lg:flex-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">LOINC hasil (SatuSehat)</span>
            <LoincField
              compact
              value={{ loincCode: param.loincCode, loincDisplay: param.loincDisplay }}
              onChange={(v) => onPatch(v)}
              displayPlaceholder="Nama LOINC parameter…"
            />
          </div>

          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Metode (opsional)</span>
            <input
              type="text"
              value={param.metode ?? ""}
              onChange={(e) => onPatch({ metode: e.target.value || undefined })}
              placeholder="Override metode tes…"
              className={cn(cellInput, "py-2")}
            />
          </label>
        </div>

        {/* Numerik: rentang rujukan + kritis + delta */}
        {numerik && (
          <>
            <RentangRujukan param={param} onUbah={(rujukan) => onPatch({ rujukan })} />

            {/* Nilai kritis + delta */}
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-amber-100 bg-amber-50/40 p-2.5 sm:grid-cols-4">
              <CritField label="Kritis bawah" value={param.criticalLow} onChange={(v) => onPatch({ criticalLow: v })} />
              <CritField label="Kritis atas" value={param.criticalHigh} onChange={(v) => onPatch({ criticalHigh: v })} />
              <CritField label="Delta absolut" value={param.deltaAbsolute} onChange={(v) => onPatch({ deltaAbsolute: v })} />
              <CritField label="Delta %" value={param.deltaPercent} onChange={(v) => onPatch({ deltaPercent: v })} />
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

function CritField({
  label, value, onChange,
}: {
  label: string; value: number | undefined; onChange: (v: number | undefined) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-700/80">{label}</span>
      <input
        type="number" step="any"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        placeholder="—"
        className="w-full rounded border border-amber-200 bg-white px-2 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-amber-400 focus:ring-1 focus:ring-amber-100"
      />
    </label>
  );
}
