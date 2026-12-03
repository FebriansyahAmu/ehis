"use client";

import { useState, useRef, useCallback, useId } from "react";
import { motion } from "framer-motion";
import {
  Upload, FileText, FileSpreadsheet, AlertTriangle, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { IcdJenis } from "@/lib/master/icdMock";
import {
  type ParsedFile,
  parseCsvContent, parseExcelFile, readFileAsText, detectFileMode,
} from "./importHelpers";
import PilihJenisIcd from "../PilihJenisIcd";

interface Props {
  jenis: IcdJenis;
  onJenisChange: (j: IcdJenis) => void;
  onFileParsed: (p: ParsedFile) => void;
}

interface SelectedFileInfo {
  file: File;
  mode: "csv" | "excel" | "unsupported";
}

export default function StepUpload({
  jenis, onJenisChange, onFileParsed,
}: Props) {
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelectedFileInfo | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const idJenis = useId();

  const handlePick = (file: File | null | undefined) => {
    if (!file) return;
    const mode = detectFileMode(file);
    setSelected({ file, mode });
    setError(null);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    handlePick(f);
  };

  const parseAndContinue = useCallback(async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      if (selected.mode === "unsupported") {
        setError("Format file tidak didukung. Gunakan .xlsx, .xls, atau .csv");
        return;
      }
      if (selected.mode === "csv") {
        const text = await readFileAsText(selected.file);
        const { headers, rows } = parseCsvContent(text);
        if (headers.length === 0) {
          setError("File kosong atau tidak ada header.");
          return;
        }
        // Semua baris diproses & di-import; tabel preview punya slice sendiri.
        const parsed: ParsedFile = {
          mode: "csv",
          fileName: selected.file.name,
          headers,
          rows,
          totalRows: rows.length,
          truncated: false,
        };
        onFileParsed(parsed);
      } else {
        // excel: parsing real via SheetJS (sheet pertama). Semua baris diproses.
        const { headers, rows } = await parseExcelFile(selected.file);
        if (headers.length === 0) {
          setError("File Excel kosong atau sheet pertama tidak punya header.");
          return;
        }
        const parsed: ParsedFile = {
          mode: "excel",
          fileName: selected.file.name,
          headers,
          rows,
          totalRows: rows.length,
          truncated: false,
        };
        onFileParsed(parsed);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membaca file");
    } finally {
      setBusy(false);
    }
  }, [selected, onFileParsed]);

  return (
    <div className="flex flex-col gap-4">
      {/* Jenis selector — 2×2: kolom diagnosis | prosedur, baris WHO lalu IM */}
      <section>
        <p id={idJenis} className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
          1. Target Import
        </p>
        <p className="mb-2 text-[10.5px] text-slate-500">
          Pilih jenis kode yang akan di-import. Berkas yang membawa kolom SAB
          (mis. <span className="font-medium tabular-nums text-slate-700">ICD10_2010_IM</span>) menyesuaikan target otomatis;
          berkas gabungan ICD-9 IM + ICD-10 IM dipisah per baris ke katalognya masing-masing.
        </p>
        <PilihJenisIcd idLabel={idJenis} value={jenis} onChange={onJenisChange} />
      </section>

      {/* File upload */}
      <section>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
          2. Pilih File Dataset
        </p>

        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 transition",
            drag
              ? "border-sky-400 bg-sky-50/70"
              : selected
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-slate-300 bg-slate-50/60 hover:border-sky-300 hover:bg-sky-50/30",
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => handlePick(e.target.files?.[0])}
          />

          {selected ? (
            <SelectedPreview info={selected} />
          ) : (
            <>
              <Upload size={32} className={cn(drag ? "text-sky-500" : "text-slate-400")} />
              <p className="mt-2 text-xs font-semibold text-slate-700">
                {drag ? "Lepaskan file di sini…" : "Drag & drop file ke sini, atau klik untuk pilih"}
              </p>
              <p className="mt-1 text-[10.5px] text-slate-500">
                Format: .xlsx · .xls · .csv · semua baris diproses
              </p>
            </>
          )}
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2"
          >
            <AlertTriangle size={13} className="mt-0.5 shrink-0 text-rose-600" />
            <p className="text-[11px] text-rose-700">{error}</p>
          </motion.div>
        )}

        {selected && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={parseAndContinue}
              disabled={busy || selected.mode === "unsupported"}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                busy || selected.mode === "unsupported"
                  ? "cursor-not-allowed bg-slate-200 text-slate-400"
                  : "bg-sky-600 text-white hover:bg-sky-700",
              )}
            >
              {busy ? "Memproses…" : "Baca File"}
            </button>
          </div>
        )}
      </section>

      {/* Info bar — format expected */}
      <section className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
        <div className="flex items-start gap-2">
          <Info size={13} className="mt-0.5 shrink-0 text-slate-500" />
          <div className="flex-1 text-[10.5px] leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-700">Format file yang diharapkan</p>
            <p className="mt-0.5">
              Baris 1 = header kolom, wajib ada kolom kode dan display. Kolom dikenali otomatis di langkah berikutnya:
            </p>
            <ul className="mt-1 flex flex-col gap-0.5">
              <li>
                <strong>WHO (SatuSehat)</strong> — <span className="font-medium tabular-nums text-slate-700">CODE · DISPLAY · VERSION</span>
              </li>
              <li>
                <strong>IM (Kemenkes)</strong> —{" "}
                <span className="font-medium tabular-nums text-slate-700">CODE · CODE2 · STR · SAB · validcode · accpdx · asterisk · im</span>
                {" "}— ICD-9 IM dan ICD-10 IM boleh dalam satu berkas (dipisah lewat SAB)
              </li>
            </ul>
            <p className="mt-1 text-slate-500">
              Kode ICD-9 yang tersimpan sebagai angka oleh Excel (<span className="font-medium tabular-nums text-slate-700">0,01</span>) dipulihkan
              ke bentuk baku (<span className="font-medium tabular-nums text-slate-700">00.01</span>) memakai CODE2 dan urutan berkas.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

// ── Selected file preview ────────────────────────────────

function SelectedPreview({ info }: { info: SelectedFileInfo }) {
  const fileIcon = info.mode === "csv" ? FileText : FileSpreadsheet;
  const FileIcon = fileIcon;
  const sizeKb = (info.file.size / 1024).toFixed(1);
  return (
    <div className="flex items-center gap-3">
      <FileIcon size={28} className={cn(
        info.mode === "csv" ? "text-emerald-600"
        : info.mode === "excel" ? "text-sky-600"
        : "text-slate-400",
      )} />
      <div className="min-w-0 text-left">
        <p className="truncate text-xs font-bold text-slate-800">{info.file.name}</p>
        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
          <span>{sizeKb} KB</span>
          <span className="text-slate-300">·</span>
          <span className={cn(
            "rounded px-1.5 py-0 font-semibold",
            info.mode === "csv"     ? "bg-emerald-100 text-emerald-700"
            : info.mode === "excel" ? "bg-sky-100 text-sky-700"
            : "bg-rose-100 text-rose-700",
          )}>
            {info.mode === "csv" ? "CSV"
              : info.mode === "excel" ? "Excel"
              : "Tidak didukung"}
          </span>
        </div>
      </div>
    </div>
  );
}
