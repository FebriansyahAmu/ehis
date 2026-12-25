"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Loader2, Minus, Plus, Stethoscope, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtRp, katCfg, type CatalogEntry } from "./tindakanShared";

const TOMBOL_JUMLAH = "flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50";

export function KartuTindakan({ entry, pelaksanaBawaan, sibuk, terkunci, galat, onTambah, onBatal }: {
  entry: CatalogEntry;
  pelaksanaBawaan: string;
  sibuk: boolean;
  terkunci: boolean;
  galat: string | null;
  onTambah: (jumlah: number, pelaksana: string) => void;
  onBatal: () => void;
}) {
  const [jumlah, setJumlah] = useState(1);
  const [pelaksana, setPelaksana] = useState(pelaksanaBawaan);
  const cfg = katCfg(entry.kategori);

  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.99 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      className="overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-md"
    >
      <div className="flex items-start gap-2.5 border-b border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5">
        <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1", cfg.bg, cfg.text, cfg.ring)}>
          {cfg.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1", cfg.bg, cfg.text, cfg.ring)}>
              {entry.kategori}
            </span>
            {entry.kode && <span className="font-mono text-[10px] font-bold text-slate-400">{entry.kode}</span>}
            {entry.kompleksitas && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">{entry.kompleksitas}</span>
            )}
            {entry.harga != null ? (
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">{fmtRp(entry.harga)}</span>
            ) : (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 ring-1 ring-amber-200">Belum bertarif</span>
            )}
          </div>
          <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-800">{entry.nama}</p>
        </div>
        <button
          type="button"
          onClick={onBatal}
          disabled={sibuk}
          aria-label="Batal"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-indigo-300 transition hover:bg-indigo-100 hover:text-indigo-600 disabled:opacity-50"
        >
          <X size={12} />
        </button>
      </div>

      <div className="flex flex-col gap-3 p-3.5">
        <div className="flex items-end gap-4">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Jumlah</p>
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="Kurangi jumlah" disabled={sibuk || terkunci} onClick={() => setJumlah((j) => Math.max(1, j - 1))} className={TOMBOL_JUMLAH}>
                <Minus size={12} />
              </button>
              <span className="w-8 text-center text-sm font-bold tabular-nums text-slate-800">{jumlah}</span>
              <button type="button" aria-label="Tambah jumlah" disabled={sibuk || terkunci} onClick={() => setJumlah((j) => j + 1)} className={TOMBOL_JUMLAH}>
                <Plus size={12} />
              </button>
              <span className="ml-1 text-xs text-slate-400">kali</span>
            </div>
          </div>
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Dilakukan Oleh</span>
            <span className="relative block">
              <Stethoscope size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={pelaksana}
                disabled={sibuk || terkunci}
                onChange={(e) => setPelaksana(e.target.value)}
                placeholder="Nama pelaksana…"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </span>
          </label>
        </div>

        {entry.harga != null && (
          <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 ring-1 ring-emerald-100">
            <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">Subtotal</span>
            <span className="text-sm font-bold tabular-nums text-emerald-700">{fmtRp(entry.harga * jumlah)}</span>
          </div>
        )}

        {galat && (
          <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200">
            <AlertTriangle aria-hidden="true" size={13} className="mt-0.5 shrink-0 text-rose-600" />{galat}
          </p>
        )}

        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={sibuk}
            onClick={() => onTambah(jumlah, pelaksana.trim())}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60"
          >
            {sibuk ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
            {sibuk ? "Menyimpan…" : "Tambah Tindakan"}
          </button>
          <button
            type="button"
            disabled={sibuk}
            onClick={onBatal}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500 transition hover:bg-slate-50 hover:text-slate-700 disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      </div>
    </motion.div>
  );
}
