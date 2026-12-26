import { useState, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, Check, Pencil, Pill, Trash2, X } from "lucide-react";
import { Select } from "@/components/shared/inputs/Select";
import type { BarisResep } from "@/components/shared/resep/isianResep";
import { ATURAN_WAKTU, HAM_BADGE, KATEGORI_BADGE, RUTE_OPTIONS, SIGNA_OPTIONS } from "@/components/shared/resep/resepShared";
import type { AlergiObatRef } from "@/lib/alergi/cocokAlergi";
import { cn } from "@/lib/utils";
import { INPUT_CLS } from "./Medan";

export function BarisObat({
  item,
  index,
  onRemove,
  onEdit,
  alergiHit,
  peringatan,
}: {
  item: BarisResep;
  index: number;
  onRemove: () => void;
  onEdit: (updated: BarisResep) => void;
  alergiHit?: AlergiObatRef | null;
  peringatan?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ ...item });

  const d = <K extends keyof BarisResep>(k: K, v: BarisResep[K]) =>
    setDraft((prev) => ({ ...prev, [k]: v }));

  const save = () => {
    onEdit(draft);
    setEditing(false);
  };
  const cancel = () => {
    setDraft({ ...item });
    setEditing(false);
  };

  return (
    <div
      className={cn(
        "animate-fade-in rounded-xl border shadow-xs",
        alergiHit ? "border-rose-300 bg-rose-50 ring-1 ring-rose-200" : "border-slate-200 bg-white",
      )}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-center gap-2.5 p-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-500">
          <Pill size={13} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-xs font-semibold text-slate-800">
              {item.namaObat}
            </p>
            {item.isHAM && <span className={HAM_BADGE}>⚠ HAM</span>}
            {alergiHit && (
              <span
                title={`Berpotensi alergi terhadap ${alergiHit.allergen}`}
                className="flex items-center gap-0.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
              >
                <AlertTriangle size={9} /> Alergi
              </span>
            )}
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[10px] font-medium",
                KATEGORI_BADGE[item.kategori],
              )}
            >
              {item.kategori}
            </span>
            {item.kategori !== "Reguler" && !item.isHAM && (
              <span className="flex items-center gap-0.5 text-[10px] text-amber-600">
                <AlertCircle size={9} />
                Perlu persetujuan khusus
              </span>
            )}
          </div>
          {!editing && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              {item.dosis}
              {item.dosisSekali && (
                <>
                  <span className="mx-1 text-slate-300">·</span>
                  <span className="text-slate-600">{item.dosisSekali}/minum</span>
                </>
              )}
              <span className="mx-1 text-slate-300">·</span>
              <span className="font-semibold text-indigo-600">
                {item.signa}
              </span>
              <span className="mx-1 text-slate-300">·</span>
              {item.aturanPakai}
              <span className="mx-1 text-slate-300">·</span>
              {item.rute}
              {item.keterangan && (
                <span className="ml-1 italic text-slate-400">
                  ({item.keterangan})
                </span>
              )}
            </p>
          )}
          {!editing && peringatan}
          {!editing && alergiHit && (
            <p className="mt-1 flex items-start gap-1 text-[10px] font-medium text-rose-700">
              <AlertTriangle size={10} className="mt-0.5 shrink-0" />
              <span>
                Riwayat alergi: <span className="font-bold">{alergiHit.allergen}</span>
                {alergiHit.reactions.length > 0 && <> — efek: {alergiHit.reactions.join(", ")}</>}
              </span>
            </p>
          )}
        </div>
        {!editing && (
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-lg bg-slate-50 px-2 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
              ×{item.jumlah}
            </span>
            <button
              onClick={() => setEditing(true)}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-400 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600"
              aria-label="Edit aturan pakai"
            >
              <Pencil size={10} />
            </button>
            <button
              onClick={onRemove}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-500"
              aria-label="Hapus obat"
            >
              <Trash2 size={11} />
            </button>
          </div>
        )}
      </div>

      {editing && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-3 pb-3 pt-2.5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-indigo-500">
            Edit Aturan Pakai
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Signa
              </p>
              <Select
                value={draft.signa}
                onChange={(v) => d("signa", v)}
                options={SIGNA_OPTIONS.map((s) => ({ value: s.val, label: s.val }))}
              />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Waktu
              </p>
              <Select
                value={draft.aturanPakai}
                onChange={(v) => d("aturanPakai", v)}
                options={[...ATURAN_WAKTU]}
              />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Jumlah
              </p>
              <input
                type="number"
                min={1}
                value={draft.jumlah}
                onChange={(e) =>
                  d("jumlah", Math.max(1, Number(e.target.value)))
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Rute
              </p>
              <Select
                value={draft.rute}
                onChange={(v) => d("rute", v)}
                options={[...RUTE_OPTIONS]}
              />
            </div>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Dosis Sekali Minum
              </p>
              <input
                value={draft.dosisSekali ?? ""}
                onChange={(e) => d("dosisSekali", e.target.value)}
                placeholder="Mis: 1 tablet, 500 mg"
                className={cn(INPUT_CLS, "w-full")}
              />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Keterangan
              </p>
              <input
                value={draft.keterangan}
                onChange={(e) => d("keterangan", e.target.value)}
                placeholder="Keterangan tambahan..."
                className={cn(INPUT_CLS, "w-full")}
              />
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-end gap-1.5">
            <button
              onClick={cancel}
              className="flex h-7 items-center gap-1 rounded-md border border-slate-200 px-3 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100"
            >
              <X size={10} /> Batal
            </button>
            <button
              onClick={save}
              className="flex h-7 items-center gap-1 rounded-md bg-indigo-600 px-3 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
            >
              <Check size={10} /> Simpan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
