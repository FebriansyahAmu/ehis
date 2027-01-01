"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Zap, Plus, CheckCircle2,
  AlertTriangle, User, BookOpen,
  X, Calendar, Edit3, Loader2, Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { IGDPatientDetail } from "@/lib/data";
import { useSession } from "@/contexts/SessionContext";
import ConfirmDialog from "@/components/master/ruangan/ConfirmDialog";
import { getEdukasiPasienList, recordEdukasiPasien, deleteEdukasiPasien, type EdukasiPasienDTO } from "@/lib/api/asesmenMedis/edukasiPasien";
import { getEdukasiEmergencyList, recordEdukasiEmergency, deleteEdukasiEmergency, type EdukasiEmergencyDTO } from "@/lib/api/asesmenMedis/edukasiEmergency";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { jamLokal, localYmd } from "@/lib/time/localTime";

// id kunjungan DB = UUID; id demo/mock ("igd-1") tak tersimpan ke DB.
const EDU_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// â”€â”€ Shared primitives â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
      {children}
      {required && <span className="ml-0.5 text-rose-400">*</span>}
    </p>
  );
}

function TI({
  label, value, onChange, placeholder, required, type = "text",
}: {
  label: string; value: string; onChange?: (v: string) => void;
  placeholder?: string; required?: boolean; type?: string;
}) {
  return (
    <div>
      <Label required={required}>{label}</Label>
      <input
        type={type} value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        readOnly={!onChange}
        placeholder={placeholder}
        className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
      />
    </div>
  );
}

function TA({
  label, value, onChange, placeholder, rows = 2, required,
}: {
  label: string; value: string; onChange?: (v: string) => void;
  placeholder?: string; rows?: number; required?: boolean;
}) {
  return (
    <div>
      <Label required={required}>{label}</Label>
      <textarea
        rows={rows} value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        readOnly={!onChange}
        placeholder={placeholder}
        className="w-full resize-none rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
      />
    </div>
  );
}

type BlockAccent = "indigo" | "emerald" | "amber" | "rose" | "sky" | "slate";

const ACCENT_MAP: Record<BlockAccent, { header: string; icon: string; title: string }> = {
  indigo:  { header: "border-indigo-100 bg-indigo-50/60",  icon: "text-indigo-400",  title: "text-indigo-800"  },
  emerald: { header: "border-emerald-100 bg-emerald-50/60", icon: "text-emerald-500", title: "text-emerald-800" },
  amber:   { header: "border-amber-100 bg-amber-50/60",    icon: "text-amber-500",   title: "text-amber-800"   },
  rose:    { header: "border-rose-100 bg-rose-50/60",      icon: "text-rose-500",    title: "text-rose-800"    },
  sky:     { header: "border-sky-100 bg-sky-50/60",        icon: "text-sky-500",     title: "text-sky-800"     },
  slate:   { header: "border-slate-200 bg-slate-50/60",    icon: "text-slate-400",   title: "text-slate-700"   },
};

function Block({
  title, icon: Icon, children, accent = "slate", className,
}: {
  title?: string; icon?: IconComponent; children: React.ReactNode;
  accent?: BlockAccent; className?: string;
}) {
  const a = ACCENT_MAP[accent];
  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      {title && (
        <div className={cn("flex items-center gap-2 border-b px-4 py-2.5", a.header)}>
          {Icon && <Icon size={13} className={a.icon} />}
          <span className={cn("text-xs font-semibold", a.title)}>{title}</span>
        </div>
      )}
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </div>
  );
}

function ChipSelect<T extends string>({
  label, options, value, onChange, multi = false, required, activeClass,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | T[];
  onChange: (v: T | T[]) => void;
  multi?: boolean;
  required?: boolean;
  activeClass?: string;
}) {
  const isSelected = (v: T) =>
    multi ? (value as T[]).includes(v) : value === v;

  const toggle = (v: T) => {
    if (multi) {
      const arr = value as T[];
      onChange(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
    } else {
      onChange(v);
    }
  };

  return (
    <div>
      <Label required={required}>{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => toggle(opt.value)}
            className={cn(
              "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all",
              isSelected(opt.value)
                ? (activeClass ?? "border-indigo-400 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200")
                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// 1. PASIEN & KELUARGA
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const TOPIK_EDUKASI = [
  "Diagnosis & Kondisi Saat Ini",
  "Rencana Pengobatan / Terapi",
  "Efek Samping Obat",
  "Prosedur / Tindakan Medis",
  "Diet & Nutrisi",
  "Aktivitas & Mobilisasi",
  "Perawatan Luka / Stoma",
  "Kontrol Ulang / Follow-up",
  "Pencegahan Infeksi & PHBS",
  "Kebersihan & Perawatan Diri",
  "Penggunaan Alat Bantu",
  "Hak & Kewajiban Pasien",
];

const MEDIA_EDUKASI = [
  "Verbal / Lisan",
  "Leaflet / Brosur",
  "Booklet",
  "Demonstrasi Langsung",
  "Video Edukasi",
  "Poster / Gambar",
  "Aplikasi Digital",
];

const METODE_EDUKASI = [
  "Ceramah",
  "Diskusi Dua Arah",
  "Demonstrasi",
  "Simulasi / Roleplay",
  "Tanya Jawab",
];

const HAMBATAN_KOMUNIKASI = [
  "Tidak Ada",
  "Bahasa / Komunikasi",
  "Gangguan Pendengaran",
  "Gangguan Penglihatan",
  "Gangguan Kognitif",
  "Emosional / Psikologis",
  "Fisik / Kelemahan Umum",
  "Tingkat Pendidikan",
];

type Pemahaman = "paham" | "perlu_ulang" | "tidak_paham";

interface EduPKEntry {
  id: string;
  waktu: string;
  penerima: string;
  topik: string[];
  media: string[];
  metode: string;
  hambatan: string[];
  pemahaman: Pemahaman;
  petugas: string;
  catatan: string;
}

const PEMAHAMAN_CFG: Record<Pemahaman, { label: string; active: string; badge: string }> = {
  paham:       { label: "Paham / Mengerti",       active: "border-emerald-400 bg-emerald-50 text-emerald-700", badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  perlu_ulang: { label: "Perlu Pengulangan",       active: "border-amber-400 bg-amber-50 text-amber-700",       badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200"       },
  tidak_paham: { label: "Tidak / Belum Paham",     active: "border-rose-400 bg-rose-50 text-rose-700",          badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200"           },
};

// DB DTO → EduPKEntry FE (susun teks penerima & waktu utk kartu riwayat).
function dtoToPKEntry(d: EdukasiPasienDTO): EduPKEntry {
  const penerima =
    d.penerima === "Pasien"
      ? "Pasien"
      : `${d.penerima}: ${d.namaPenerima ?? ""}${d.hubungan ? ` (${d.hubungan})` : ""}`;
  const waktu = `${d.tanggal ?? localYmd(d.createdAt)} ${d.jam ?? jamLokal(d.createdAt)}`;
  return {
    id: d.id, waktu, penerima,
    topik: d.topik, media: d.media, metode: d.metode ?? "",
    hambatan: d.hambatan, pemahaman: d.pemahaman, petugas: d.petugas, catatan: d.catatan ?? "",
  };
}

function PasienKeluargaPane({ kunjunganId, recordedBy }: { kunjunganId?: string; recordedBy?: string }) {
  const isPersisted = !!kunjunganId && EDU_UUID_RE.test(kunjunganId);

  const [entries, setEntries] = useState<EduPKEntry[]>([]);
  const [form, setForm] = useState({
    penerima:          "Pasien" as "Pasien" | "Keluarga" | "Wali",
    namaPenerima:      "",
    hubungan:          "",
    topik:             [] as string[],
    media:             [] as string[],
    metode:            "",
    hambatan:          [] as string[],
    catatanHambatan:   "",
    pemahaman:         "" as Pemahaman | "",
    rencanaTindakLanjut: "",
    petugas:           isPersisted ? (recordedBy ?? "") : "",
    tanggal:           localYmd(new Date()),
    waktu:             new Date().toTimeString().slice(0, 5),
    catatan:           "",
  });
  const [loading, setLoading]       = useState(isPersisted);
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<EduPKEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const setF = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  // Mode DB: nama petugas = user login (server derive dari actor); jaga sinkron.
  useEffect(() => {
    if (isPersisted && recordedBy) setForm((p) => ({ ...p, petugas: recordedBy }));
  }, [isPersisted, recordedBy]);

  // Muat riwayat edukasi dari DB (kunjungan nyata). Mock → kosong (demo lokal).
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    setLoading(true);
    (async () => {
      try {
        const rows = await getEdukasiPasienList(kunjunganId!, ac.signal);
        if (ac.signal.aborted) return;
        setEntries(rows.map(dtoToPKEntry));
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError(e instanceof ApiError ? e.message : "Gagal memuat riwayat edukasi.");
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [kunjunganId, isPersisted]);

  const canAdd = form.topik.length > 0 && form.pemahaman !== "" && form.petugas.trim() !== "" && !saving;

  function resetForm() {
    setForm((p) => ({
      ...p,
      topik: [], media: [], metode: "", hambatan: [], catatanHambatan: "",
      pemahaman: "", catatan: "", rencanaTindakLanjut: "", namaPenerima: "", hubungan: "",
      petugas: isPersisted ? (recordedBy ?? "") : "",
    }));
  }

  async function handleAdd() {
    if (!canAdd) return;

    // Mode DB: persist 1 catatan (append) → prepend hasil server ke riwayat.
    if (isPersisted) {
      setSaving(true); setError(null);
      try {
        const dto = await recordEdukasiPasien(kunjunganId!, {
          penerima: form.penerima,
          namaPenerima: form.penerima !== "Pasien" ? (form.namaPenerima.trim() || undefined) : undefined,
          hubungan: form.penerima !== "Pasien" ? (form.hubungan.trim() || undefined) : undefined,
          topik: form.topik,
          media: form.media,
          metode: form.metode || undefined,
          hambatan: form.hambatan,
          catatanHambatan: form.catatanHambatan.trim() || undefined,
          pemahaman: form.pemahaman as Pemahaman,
          rencanaTindakLanjut: form.rencanaTindakLanjut.trim() || undefined,
          catatan: form.catatan.trim() || undefined,
          tanggal: form.tanggal || undefined,
          jam: form.waktu || undefined,
        });
        setEntries((p) => [dtoToPKEntry(dto), ...p]);
        resetForm();
        toast.success("Catatan edukasi tersimpan", "Tercatat ke rekam medis.");
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Gagal menyimpan catatan edukasi.");
      } finally {
        setSaving(false);
      }
      return;
    }

    // Demo (mock) — lokal saja.
    const penerimaTeks =
      form.penerima === "Pasien"
        ? "Pasien"
        : `${form.penerima}: ${form.namaPenerima}${form.hubungan ? ` (${form.hubungan})` : ""}`;
    setEntries((p) => [
      {
        id: `pk-${Date.now()}`,
        waktu: `${form.tanggal} ${form.waktu}`,
        penerima: penerimaTeks,
        topik: form.topik,
        media: form.media,
        metode: form.metode,
        hambatan: form.hambatan,
        pemahaman: form.pemahaman as Pemahaman,
        petugas: form.petugas,
        catatan: form.catatan,
      },
      ...p,
    ]);
    resetForm();
  }

  // Hapus 1 catatan → soft-delete (DELETE), dikonfirmasi via dialog. Mock → hapus lokal.
  async function confirmDelete() {
    const target = confirmDel;
    if (!target || deletingId) return;
    if (!isPersisted) {
      setEntries((p) => p.filter((e) => e.id !== target.id));
      setConfirmDel(null);
      return;
    }
    setDeletingId(target.id); setError(null);
    try {
      await deleteEdukasiPasien(kunjunganId!, target.id);
      setEntries((p) => p.filter((e) => e.id !== target.id));
      toast.success("Catatan edukasi dihapus", "Dihapus dari rekam medis.");
      setConfirmDel(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal menghapus catatan edukasi.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      {/* â”€â”€ Form â”€â”€ */}
      <div className="flex flex-col gap-3 lg:flex-1 lg:min-w-0">

        {loading && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
            <Loader2 size={13} className="animate-spin" /> Memuat riwayat edukasi…
          </div>
        )}
        {error && (
          <div role="alert" className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertTriangle size={13} className="shrink-0" /> {error}
          </div>
        )}

        <Block title="Identitas Penerima Edukasi" icon={User} accent="indigo">
          <div>
            <Label required>Penerima Edukasi</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["Pasien", "Keluarga", "Wali"] as const).map((p) => (
                <button
                  key={p} type="button"
                  onClick={() => setF("penerima", p)}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition",
                    form.penerima === p
                      ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          {form.penerima !== "Pasien" && (
            <div className="grid gap-2 sm:grid-cols-2">
              <TI label="Nama Penerima" required value={form.namaPenerima}
                onChange={(v) => setF("namaPenerima", v)} placeholder="Nama lengkap..." />
              <TI label="Hubungan dengan Pasien" value={form.hubungan}
                onChange={(v) => setF("hubungan", v)} placeholder="Suami / Istri / Anak / Orang Tua..." />
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <TI label="Tanggal" type="date" value={form.tanggal} onChange={(v) => setF("tanggal", v)} />
            <TI label="Waktu" type="time" value={form.waktu} onChange={(v) => setF("waktu", v)} />
          </div>
        </Block>

        <Block title="Materi & Metode Edukasi" icon={BookOpen} accent="sky">
          <ChipSelect
            label="Topik Edukasi" required
            options={TOPIK_EDUKASI.map((t) => ({ value: t, label: t }))}
            value={form.topik} onChange={(v) => setF("topik", v as string[])} multi
            activeClass="border-sky-400 bg-sky-50 text-sky-700 ring-1 ring-sky-200"
          />
          <ChipSelect
            label="Media yang Digunakan"
            options={MEDIA_EDUKASI.map((m) => ({ value: m, label: m }))}
            value={form.media} onChange={(v) => setF("media", v as string[])} multi
            activeClass="border-sky-400 bg-sky-50 text-sky-700 ring-1 ring-sky-200"
          />
          <ChipSelect
            label="Metode Penyampaian"
            options={METODE_EDUKASI.map((m) => ({ value: m, label: m }))}
            value={form.metode} onChange={(v) => setF("metode", v as string)}
          />
          <ChipSelect
            label="Hambatan Komunikasi"
            options={HAMBATAN_KOMUNIKASI.map((h) => ({ value: h, label: h }))}
            value={form.hambatan} onChange={(v) => setF("hambatan", v as string[])} multi
            activeClass="border-amber-400 bg-amber-50 text-amber-700 ring-1 ring-amber-200"
          />
          {form.hambatan.length > 0 && !form.hambatan.includes("Tidak Ada") && (
            <TA label="Keterangan Hambatan" rows={2} value={form.catatanHambatan}
              onChange={(v) => setF("catatanHambatan", v)}
              placeholder="Jelaskan hambatan yang ditemukan dan solusi yang dilakukan..." />
          )}
        </Block>

        <Block title="Evaluasi Pemahaman" icon={CheckCircle2} accent="emerald">
          <div>
            <Label required>Tingkat Pemahaman Setelah Edukasi</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["paham", "perlu_ulang", "tidak_paham"] as Pemahaman[]).map((val) => {
                const cfg = PEMAHAMAN_CFG[val];
                return (
                  <button
                    key={val} type="button"
                    onClick={() => setF("pemahaman", val)}
                    className={cn(
                      "rounded-lg border px-2 py-2.5 text-center text-[11px] font-semibold leading-tight transition",
                      form.pemahaman === val ? cfg.active : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                    )}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
          {(form.pemahaman === "perlu_ulang" || form.pemahaman === "tidak_paham") && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                <AlertTriangle size={11} />
                Rencana Re-edukasi Diperlukan
              </p>
              <TA label="Rencana Tindak Lanjut" rows={2} value={form.rencanaTindakLanjut}
                onChange={(v) => setF("rencanaTindakLanjut", v)}
                placeholder="Jadwal pengulangan, media alternatif, konsultasi..." />
            </div>
          )}
          <TA label="Catatan Tambahan" rows={2} value={form.catatan}
            onChange={(v) => setF("catatan", v)}
            placeholder="Respon pasien/keluarga, kondisi khusus, catatan penting..." />
        </Block>

        <Block title="Petugas Pelaksana" accent="slate">
          <TI
            label={isPersisted ? "Nama Petugas / Edukator (user login)" : "Nama Petugas / Edukator"}
            required={!isPersisted}
            value={form.petugas}
            onChange={isPersisted ? undefined : (v) => setF("petugas", v)}
            placeholder="Nama lengkap + gelar..."
          />
          <button
            type="button" onClick={handleAdd} disabled={!canAdd}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            {saving ? "Menyimpan…" : "Simpan Catatan Edukasi"}
          </button>
        </Block>
      </div>

      {/* â”€â”€ History â”€â”€ */}
      <div className="flex flex-col gap-3 lg:w-80 lg:shrink-0">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-700">
            Riwayat Edukasi
            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
              {entries.length}
            </span>
          </p>
        </div>
        {entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center shadow-sm">
            <BookOpen size={20} className="mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-medium text-slate-400">Belum ada catatan edukasi</p>
            <p className="text-[10px] text-slate-300">Isi form dan simpan untuk mulai</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {entries.map((e) => {
                const cfg = PEMAHAMAN_CFG[e.pemahaman];
                return (
                  <motion.div
                    key={e.id}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">{e.waktu}</span>
                      <div className="flex items-center gap-1.5">
                        <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-bold", cfg.badge)}>
                          {cfg.label}
                        </span>
                        <button
                          type="button" onClick={() => setConfirmDel(e)} disabled={deletingId === e.id}
                          className="shrink-0 rounded-md p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50"
                          aria-label="Hapus catatan edukasi"
                        >
                          {deletingId === e.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-slate-700">{e.penerima}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {e.topik.slice(0, 3).map((t) => (
                        <span key={t} className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-600">{t}</span>
                      ))}
                      {e.topik.length > 3 && (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">+{e.topik.length - 3} lainnya</span>
                      )}
                    </div>
                    {e.catatan && <p className="mt-1.5 text-[11px] italic text-slate-400 leading-relaxed">{e.catatan}</p>}
                    <p className="mt-2 text-[10px] text-slate-400">{e.petugas}</p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDel !== null}
        kindLabel="Catatan Edukasi"
        name={confirmDel?.penerima ?? ""}
        kode={confirmDel?.waktu}
        icon={BookOpen}
        busy={deletingId !== null && deletingId === confirmDel?.id}
        message={
          <>
            Catatan edukasi ini akan{" "}
            <span className="rounded-md bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-600 ring-1 ring-rose-100">
              dihapus
            </span>{" "}
            dari rekam medis kunjungan ini.
          </>
        }
        onConfirm={confirmDelete}
        onCancel={() => { if (deletingId === null) setConfirmDel(null); }}
      />
    </div>
  );
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// 2. EMERGENCY
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const TANDA_BAHAYA = [
  "Nyeri Dada / Sesak Nafas",
  "Penurunan Kesadaran / Pingsan",
  "Perdarahan Tidak Terkontrol",
  "Demam Tinggi (> 38.5Â°C)",
  "Mual / Muntah Persisten",
  "Kejang",
  "Kulit Pucat / Sianosis",
  "Luka Tidak Sembuh / Infeksi",
  "Nyeri Tidak Tertahankan",
  "Sesak saat Istirahat",
  "Bengkak Mendadak",
  "Pusing / Kehilangan Keseimbangan",
];

const TIPE_INSTRUKSI = [
  "Instruksi Discharge",
  "Follow-up / Kontrol",
  "Emergency Response",
  "Edukasi Pra-Tindakan",
  "Tindak Lanjut Rawat Inap",
];

interface EmergencyEntry {
  id: string;
  waktu: string;
  tipe: string;
  instruksi: string;
  tandaBahaya: string[];
  followUpDate: string;
  kontakEmergency: string;
  petugas: string;
}

// DB DTO → EmergencyEntry FE (susun teks waktu utk kartu riwayat).
function dtoToEmEntry(d: EdukasiEmergencyDTO): EmergencyEntry {
  return {
    id: d.id,
    waktu: new Date(d.createdAt).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }),
    tipe: d.tipe,
    instruksi: d.instruksi,
    tandaBahaya: d.tandaBahaya,
    followUpDate: d.followUpDate ?? "",
    kontakEmergency: d.kontakEmergency ?? "",
    petugas: d.petugas,
  };
}

function EmergencyPane({ kunjunganId, recordedBy }: { kunjunganId?: string; recordedBy?: string }) {
  const isPersisted = !!kunjunganId && EDU_UUID_RE.test(kunjunganId);

  const [entries, setEntries] = useState<EmergencyEntry[]>([]);
  const [form, setForm] = useState({
    tipe:             "Instruksi Discharge",
    instruksi:        "",
    instruksiObat:    "",
    diet:             "",
    aktivitas:        "",
    tandaBahaya:      [] as string[],
    followUpDate:     "",
    followUpLokasi:   "",
    kontakEmergency:  "",
    catatan:          "",
    petugas:          isPersisted ? (recordedBy ?? "") : "",
  });
  const [loading, setLoading]       = useState(isPersisted);
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<EmergencyEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const setF = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  // Mode DB: nama petugas = user login (server derive); jaga sinkron.
  useEffect(() => {
    if (isPersisted && recordedBy) setForm((p) => ({ ...p, petugas: recordedBy }));
  }, [isPersisted, recordedBy]);

  // Muat riwayat instruksi dari DB (kunjungan nyata). Mock → kosong (demo lokal).
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    setLoading(true);
    (async () => {
      try {
        const rows = await getEdukasiEmergencyList(kunjunganId!, ac.signal);
        if (ac.signal.aborted) return;
        setEntries(rows.map(dtoToEmEntry));
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError(e instanceof ApiError ? e.message : "Gagal memuat riwayat instruksi.");
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [kunjunganId, isPersisted]);

  const canAdd = form.instruksi.trim() !== "" && form.petugas.trim() !== "" && !saving;

  function resetForm() {
    setForm((p) => ({
      ...p, instruksi: "", instruksiObat: "", diet: "", aktivitas: "",
      tandaBahaya: [], followUpDate: "", followUpLokasi: "", kontakEmergency: "", catatan: "",
      petugas: isPersisted ? (recordedBy ?? "") : "",
    }));
  }

  async function handleAdd() {
    if (!canAdd) return;

    // Mode DB: persist 1 instruksi (append) → prepend hasil server ke riwayat.
    if (isPersisted) {
      setSaving(true); setError(null);
      try {
        const dto = await recordEdukasiEmergency(kunjunganId!, {
          tipe: form.tipe as EdukasiEmergencyDTO["tipe"],
          instruksi: form.instruksi.trim(),
          instruksiObat: form.instruksiObat.trim() || undefined,
          diet: form.diet.trim() || undefined,
          aktivitas: form.aktivitas.trim() || undefined,
          tandaBahaya: form.tandaBahaya,
          followUpDate: form.followUpDate || undefined,
          followUpLokasi: form.followUpLokasi.trim() || undefined,
          kontakEmergency: form.kontakEmergency.trim() || undefined,
          catatan: form.catatan.trim() || undefined,
        });
        setEntries((p) => [dtoToEmEntry(dto), ...p]);
        resetForm();
        toast.success("Instruksi emergency tersimpan", "Tercatat ke rekam medis.");
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Gagal menyimpan instruksi emergency.");
      } finally {
        setSaving(false);
      }
      return;
    }

    // Demo (mock) — lokal saja.
    setEntries((p) => [
      {
        id: `em-${Date.now()}`,
        waktu: new Date().toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }),
        tipe: form.tipe,
        instruksi: form.instruksi,
        tandaBahaya: form.tandaBahaya,
        followUpDate: form.followUpDate,
        kontakEmergency: form.kontakEmergency,
        petugas: form.petugas,
      },
      ...p,
    ]);
    resetForm();
  }

  // Hapus 1 instruksi → soft-delete (DELETE), dikonfirmasi via dialog. Mock → hapus lokal.
  async function confirmDelete() {
    const target = confirmDel;
    if (!target || deletingId) return;
    if (!isPersisted) {
      setEntries((p) => p.filter((e) => e.id !== target.id));
      setConfirmDel(null);
      return;
    }
    setDeletingId(target.id); setError(null);
    try {
      await deleteEdukasiEmergency(kunjunganId!, target.id);
      setEntries((p) => p.filter((e) => e.id !== target.id));
      toast.success("Instruksi emergency dihapus", "Dihapus dari rekam medis.");
      setConfirmDel(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal menghapus instruksi emergency.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <div className="flex flex-col gap-3 lg:flex-1 lg:min-w-0">

        {loading && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
            <Loader2 size={13} className="animate-spin" /> Memuat riwayat instruksi…
          </div>
        )}
        {error && (
          <div role="alert" className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertTriangle size={13} className="shrink-0" /> {error}
          </div>
        )}

        <Block title="Tipe Instruksi" icon={Zap} accent="amber">
          <div>
            <Label required>Jenis Instruksi</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TIPE_INSTRUKSI.map((t) => (
                <button
                  key={t} type="button"
                  onClick={() => setF("tipe", t)}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-center text-[11px] font-medium leading-tight transition",
                    form.tipe === t
                      ? "border-amber-400 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </Block>

        <Block title="Instruksi Utama" icon={Edit3} accent="indigo">
          <TA label="Instruksi untuk Pasien / Keluarga" required rows={3} value={form.instruksi}
            onChange={(v) => setF("instruksi", v)}
            placeholder="Tuliskan instruksi lengkap dan jelas untuk pasien/keluarga di rumah..." />
          <div className="grid gap-2 sm:grid-cols-2">
            <TA label="Instruksi Obat" rows={3} value={form.instruksiObat}
              onChange={(v) => setF("instruksiObat", v)}
              placeholder={"Nama obat, dosis, waktu minum\nContoh: Amlodipin 5 mg â€” 1x sehari pagi"} />
            <TA label="Diet & Nutrisi" rows={3} value={form.diet}
              onChange={(v) => setF("diet", v)}
              placeholder="Pantangan makanan, diet khusus, asupan cairan..." />
          </div>
          <TA label="Aktivitas & Mobilisasi" rows={2} value={form.aktivitas}
            onChange={(v) => setF("aktivitas", v)}
            placeholder="Batasan aktivitas, istirahat yang dianjurkan, olahraga..." />
        </Block>

        <Block title="Tanda Bahaya â€” Kapan Harus Segera ke IGD" icon={AlertTriangle} accent="rose">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Pilih kondisi yang mengharuskan pasien <strong className="text-rose-700">segera kembali ke IGD</strong> atau menghubungi layanan darurat:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {TANDA_BAHAYA.map((opt) => {
              const sel = form.tandaBahaya.includes(opt);
              return (
                <button
                  key={opt} type="button"
                  onClick={() => setF("tandaBahaya", sel ? form.tandaBahaya.filter((x) => x !== opt) : [...form.tandaBahaya, opt])}
                  className={cn(
                    "flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
                    sel
                      ? "border-rose-400 bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      : "border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600",
                  )}
                >
                  {sel && <X size={9} />}
                  {opt}
                </button>
              );
            })}
          </div>
        </Block>

        <Block title="Follow-up & Kontak Darurat" icon={Calendar} accent="sky">
          <div className="grid gap-2 sm:grid-cols-2">
            <TI label="Tanggal Kontrol Berikutnya" type="date"
              value={form.followUpDate} onChange={(v) => setF("followUpDate", v)} />
            <TI label="Lokasi / Poli Tujuan Kontrol" value={form.followUpLokasi}
              onChange={(v) => setF("followUpLokasi", v)} placeholder="Poli Jantung, IGD, Puskesmas..." />
          </div>
          <TI label="Kontak Darurat / Hotline RS" value={form.kontakEmergency}
            onChange={(v) => setF("kontakEmergency", v)} placeholder="Nomor IGD, hotline, nomor dokter..." />
        </Block>

        <Block title="Petugas" accent="slate">
          <TI
            label={isPersisted ? "Nama Petugas (user login)" : "Nama Petugas"}
            required={!isPersisted}
            value={form.petugas}
            onChange={isPersisted ? undefined : (v) => setF("petugas", v)}
            placeholder="Nama lengkap + gelar..."
          />
          <button
            type="button" onClick={handleAdd} disabled={!canAdd}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            {saving ? "Menyimpan…" : "Simpan Instruksi Emergency"}
          </button>
        </Block>
      </div>

      {/* History */}
      <div className="flex flex-col gap-3 lg:w-80 lg:shrink-0">
        <p className="text-xs font-semibold text-slate-700">
          Riwayat Instruksi
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">{entries.length}</span>
        </p>
        {entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center shadow-sm">
            <Zap size={20} className="mx-auto mb-2 text-slate-300" />
            <p className="text-xs text-slate-400">Belum ada instruksi</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {entries.map((e) => (
              <motion.div
                key={e.id}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">{e.tipe}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-slate-400">{e.waktu}</span>
                    <button
                      type="button" onClick={() => setConfirmDel(e)} disabled={deletingId === e.id}
                      className="shrink-0 rounded-md p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50"
                      aria-label="Hapus instruksi emergency"
                    >
                      {deletingId === e.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-700 line-clamp-3">{e.instruksi}</p>
                {e.tandaBahaya.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {e.tandaBahaya.slice(0, 2).map((t) => (
                      <span key={t} className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] text-rose-600">{t}</span>
                    ))}
                    {e.tandaBahaya.length > 2 && (
                      <span className="text-[10px] text-slate-400">+{e.tandaBahaya.length - 2} lainnya</span>
                    )}
                  </div>
                )}
                <p className="mt-2 text-[10px] text-slate-400">{e.petugas}</p>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDel !== null}
        kindLabel="Instruksi Emergency"
        name={confirmDel?.tipe ?? ""}
        kode={confirmDel?.waktu}
        icon={Zap}
        busy={deletingId !== null && deletingId === confirmDel?.id}
        message={
          <>
            Instruksi emergency ini akan{" "}
            <span className="rounded-md bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-600 ring-1 ring-rose-100">
              dihapus
            </span>{" "}
            dari rekam medis kunjungan ini.
          </>
        }
        onConfirm={confirmDelete}
        onCancel={() => { if (deletingId === null) setConfirmDel(null); }}
      />
    </div>
  );
}


// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Main export
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const EDU_TABS = [
  { key: "pk",        label: "Pasien & Keluarga", icon: Users, accent: "indigo" },
  { key: "emergency", label: "Emergency",          icon: Zap,   accent: "amber"  },
] as const;

type EduTabKey = typeof EDU_TABS[number]["key"];

const ACTIVE_STYLES: Record<string, string> = {
  indigo: "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80",
  amber:  "bg-white text-amber-700 shadow-sm ring-1 ring-slate-200/80",
};

export default function EdukasiPane({ patient }: { patient: IGDPatientDetail }) {
  const { session } = useSession();
  const [active, setActive] = useState<EduTabKey>("pk");

  return (
    <div className="flex flex-col gap-3">
      {/* Sub-tab nav */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/60 p-1">
        {EDU_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActive(tab.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition",
                isActive ? ACTIVE_STYLES[tab.accent] : "text-slate-500 hover:text-slate-700",
              )}
            >
              <Icon size={12} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content with fade transition */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={active}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={{ duration: 0.15 }}
        >
          {active === "pk"        && <PasienKeluargaPane kunjunganId={patient.id} recordedBy={session?.namaTampil} />}
          {active === "emergency" && <EmergencyPane kunjunganId={patient.id} recordedBy={session?.namaTampil} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
