"use client";

// Sub-tab "Diagnosa & rencana" — form asuhan (SDKI/SLKI/SIKI) kiri + daftar diagnosa kanan
// (verifikasi, evaluasi shift). Dipindah utuh dari KeperawatanTab IGD/RI; state `entries` dipegang
// induk agar sub-tab Implementasi membaca rencana yang sama.

import { useState, type Dispatch, type SetStateAction } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, Copy, Edit2, HeartHandshake, LayoutList, Plus, X } from "lucide-react";
import type { AsuhanKeperawatanEntry, EvaluasiShift } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { STATUS_LUARAN_CONFIG, type AsuhanFormState, type SdkiCatalogItem } from "@/components/shared/medical-records/keperawatanShared";
import {
  createAsuhanKeperawatan, updateAsuhanKeperawatan, deleteAsuhanKeperawatan, addEvaluasiShift,
} from "@/lib/api/keperawatan/asuhanKeperawatan";
import AsuhanForm, { type FormMode } from "./AsuhanForm";
import { useAturanShift } from "@/hooks/useAturanShift";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { shiftPada } from "@/lib/shift/jamShift";
import AsuhanCard from "./AsuhanCard";
import type { EvalDraft } from "./EvaluasiForm";
import {
  dtDisplayDate, dtTimePart, dtoToEntry, formStateFromEntry, formToInput, genId, localToIso,
} from "./keperawatanMap";

const PANEL_HDR: Record<FormMode, { bg: string; label: string; labelCls: string; iconBg: string; border: string }> = {
  new:  { bg: "border-slate-200 bg-slate-50", label: "Tambah asuhan keperawatan", labelCls: "text-slate-600", iconBg: "bg-white text-teal-600 ring-1 ring-teal-300", border: "border-slate-200" },
  edit: { bg: "border-amber-200 bg-amber-50", label: "Ubah asuhan keperawatan",   labelCls: "text-amber-800", iconBg: "bg-amber-500 text-white",                   border: "border-amber-300" },
  copy: { bg: "border-sky-200 bg-sky-50",     label: "Salin asuhan keperawatan",  labelCls: "text-sky-700",   iconBg: "bg-sky-500 text-white",                     border: "border-sky-300" },
};

interface Props {
  kunjunganId: string;
  isPersisted: boolean;
  entries: AsuhanKeperawatanEntry[];
  setEntries: Dispatch<SetStateAction<AsuhanKeperawatanEntry[]>>;
  catalog?: SdkiCatalogItem[];
  petugasLogin?: string;
}

export default function AsuhanPane({ kunjunganId, isPersisted, entries, setEntries, catalog, petugasLogin }: Props) {
  const aturanShift = useAturanShift();
  const [editId, setEditId] = useState<string | null>(null);
  const [copySource, setCopySource] = useState<AsuhanKeperawatanEntry | undefined>(undefined);

  const formMode: FormMode = editId ? "edit" : copySource ? "copy" : "new";
  const editEntry = editId ? entries.find((e) => e.id === editId) : undefined;
  const formInitial: AsuhanFormState | undefined = editEntry
    ? formStateFromEntry(editEntry)
    : copySource ? formStateFromEntry(copySource) : undefined;
  const formKey = editId ? `edit-${editId}` : copySource ? `copy-${copySource.id}` : "new";

  async function handleSave(data: AsuhanFormState) {
    if (!isPersisted) {
      if (editId) setEntries((p) => p.map((e) => (e.id === editId ? { ...e, ...data } : e)));
      else setEntries((p) => [...p, { id: genId(), ...data, verified: false, verifiedBy: "", verifiedAt: "", evaluasi: [], aktif: true }]);
      setEditId(null); setCopySource(undefined);
      return;
    }
    try {
      if (editId) {
        const dto = await updateAsuhanKeperawatan(kunjunganId, editId, formToInput(data));
        setEntries((p) => p.map((e) => (e.id === editId ? dtoToEntry(dto) : e)));
        toast.success("Asuhan diperbarui", dto.diagnosa);
      } else {
        const dto = await createAsuhanKeperawatan(kunjunganId, formToInput(data));
        setEntries((p) => [...p, dtoToEntry(dto)]);
        toast.success("Asuhan ditambahkan", dto.diagnosa);
      }
      setEditId(null); setCopySource(undefined);
    } catch (e) {
      toast.error("Gagal menyimpan asuhan", e instanceof ApiError ? e.message : undefined);
    }
  }

  function handleReset() { setEditId(null); setCopySource(undefined); }

  async function handleVerify(id: string) {
    if (!isPersisted) {
      setEntries((p) => p.map((e) => (e.id === id ? { ...e, verified: true, verifiedBy: petugasLogin ?? "", verifiedAt: new Date().toLocaleDateString("id-ID") } : e)));
      return;
    }
    try {
      const dto = await updateAsuhanKeperawatan(kunjunganId, id, { verified: true });
      setEntries((p) => p.map((e) => (e.id === id ? dtoToEntry(dto) : e)));
      toast.success("Asuhan diverifikasi", `oleh ${dto.verifiedBy}`);
    } catch (e) {
      toast.error("Gagal memverifikasi", e instanceof ApiError ? e.message : undefined);
    }
  }

  async function handleDelete(id: string) {
    if (editId === id) setEditId(null);
    if (copySource?.id === id) setCopySource(undefined);
    if (!isPersisted) { setEntries((p) => p.filter((e) => e.id !== id)); return; }
    try {
      await deleteAsuhanKeperawatan(kunjunganId, id);
      setEntries((p) => p.filter((e) => e.id !== id));
      toast.success("Asuhan dihapus");
    } catch (e) {
      toast.error("Gagal menghapus asuhan", e instanceof ApiError ? e.message : undefined);
    }
  }

  async function handleAddEval(id: string, draft: EvalDraft): Promise<boolean> {
    if (!isPersisted) {
      const jam = dtTimePart(draft.waktu);
      const ev: EvaluasiShift = {
        id: genId(), tanggal: dtDisplayDate(draft.waktu), jam, shift: shiftPada(aturanShift, jam),
        subjektif: draft.subjektif, objektif: draft.objektif, statusLuaran: draft.statusLuaran, perawat: petugasLogin ?? "",
      };
      setEntries((p) => p.map((e) => (e.id === id ? { ...e, evaluasi: [...e.evaluasi, ev], statusLuaran: draft.statusLuaran } : e)));
      return true;
    }
    try {
      const dto = await kirimSekali(`evaluasi-asuhan:${id}`, {
        waktu: localToIso(draft.waktu), subjektif: draft.subjektif || undefined,
        objektif: draft.objektif, statusLuaran: draft.statusLuaran,
      }, (isi, idPermintaan) => addEvaluasiShift(kunjunganId, id, isi, idPermintaan));
      setEntries((p) => p.map((e) => (e.id === id ? dtoToEntry(dto) : e)));
      toast.success("Evaluasi shift tersimpan");
      return true;
    } catch (e) {
      toast.error("Gagal menyimpan evaluasi", e instanceof ApiError ? e.message : undefined);
      return false;
    }
  }

  const hitung = (s: AsuhanKeperawatanEntry["statusLuaran"]) => entries.filter((e) => e.statusLuaran === s).length;
  const verifiedCount = entries.filter((e) => e.verified).length;
  const pending = entries.length - verifiedCount;
  const hdr = PANEL_HDR[formMode];

  return (
    <div className="flex flex-col gap-3">
      {entries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <span className="text-[11px] text-slate-500 tabular-nums">{entries.length} diagnosa</span>
          {(["Teratasi", "Teratasi_Sebagian", "Belum_Teratasi", "Dipantau"] as const).map((s) => {
            const n = hitung(s);
            return n > 0 ? (
              <span key={s} className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums", STATUS_LUARAN_CONFIG[s].cls)}>
                {STATUS_LUARAN_CONFIG[s].label} {n}
              </span>
            ) : null;
          })}
          {verifiedCount > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 tabular-nums">
              <CheckCircle2 aria-hidden="true" className="size-2.5" />{verifiedCount} terverifikasi
            </span>
          )}
          {pending > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 tabular-nums">
              <AlertTriangle aria-hidden="true" className="size-2.5" />{pending} belum diverifikasi
            </span>
          )}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
        <div className={cn("overflow-hidden rounded-xl border shadow-xs transition-colors duration-200", hdr.border)}>
          <div className={cn("flex items-center gap-2 border-b px-4 py-3 transition-colors", hdr.bg)}>
            <div className={cn("flex h-6 w-6 items-center justify-center rounded-full", hdr.iconBg)}>
              {formMode === "edit" ? <Edit2 size={12} /> : formMode === "copy" ? <Copy size={12} /> : <Plus size={12} />}
            </div>
            <span className={cn("text-xs font-bold", hdr.labelCls)}>{hdr.label}</span>
            {formMode !== "new" && (
              <button type="button" onClick={handleReset} aria-label="Batal ubah/salin"
                className="ml-auto cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-white/60 hover:text-slate-700">
                <X size={14} />
              </button>
            )}
          </div>
          <div className="bg-slate-50/40 p-3.5">
            <AnimatePresence mode="wait">
              <motion.div key={formKey} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }}>
                <AsuhanForm initial={formInitial} mode={formMode} onSave={handleSave} onReset={handleReset} catalog={catalog} petugasLogin={petugasLogin} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 shadow-xs lg:sticky lg:top-4 lg:max-h-[calc(100vh-140px)]">
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <LayoutList size={14} className="text-slate-500" />
            <span className="text-xs font-bold text-slate-600">Daftar diagnosa keperawatan</span>
            {entries.length > 0 && (
              <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">{entries.length}</span>
            )}
          </div>
          <div className="relative flex-1 overflow-y-auto bg-white p-3">
            {entries.length === 0 ? (
              <motion.div className="flex flex-col items-center justify-center py-16 text-center"
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                  <HeartHandshake size={24} className="text-slate-300" />
                </div>
                <p className="text-sm font-semibold text-slate-400">Belum ada asuhan</p>
                <p className="mt-1.5 max-w-45 text-xs leading-relaxed text-slate-400">
                  Pilih diagnosa dari Katalog Keperawatan di sebelah kiri, lalu simpan untuk menambah asuhan
                </p>
              </motion.div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <AnimatePresence>
                  {entries.map((entry, idx) => (
                    <AsuhanCard key={entry.id} entry={entry} index={idx}
                      isEditing={editId === entry.id} isCopySource={copySource?.id === entry.id} petugasLogin={petugasLogin}
                      onEdit={() => { setCopySource(undefined); setEditId(entry.id); }}
                      onDelete={() => handleDelete(entry.id)}
                      onVerify={() => void handleVerify(entry.id)}
                      onCopyToForm={() => { setEditId(null); setCopySource(entry); }}
                      onAddEval={(ev) => handleAddEval(entry.id, ev)} />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
