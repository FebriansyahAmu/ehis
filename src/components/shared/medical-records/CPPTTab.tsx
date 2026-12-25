"use client";

// CPPT (Catatan Perkembangan Pasien Terintegrasi) — SATU komponen bersama untuk IGD · Rawat Inap ·
// Rawat Jalan · Farmasi (CPPT Apoteker). Orkestrator: muat/simpan ke medicalrecord.Cppt (mode DB,
// kunjunganId UUID) atau state lokal (pasien demo). Tampilan ada di cppt/CpptComposer (form) +
// cppt/CpptHistory (riwayat) + CPPTEntryCard.
//
// Perilaku penting:
// - Isi form TIDAK dikosongkan sebelum server menerima → gagal simpan tak menghilangkan tulisan.
// - Draf catatan baru bertahan saat pindah tab (memori, bukan storage browser — data klinis).

import { useCallback, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import type { CPPTEntry, CPPTJenis, CPPTProfesi } from "@/lib/data";
import { useSession } from "@/contexts/SessionContext";
import { berkode, pesanServer } from "@/lib/api/galat";
import { bisaVerifikasi, profesiPenulis } from "@/lib/cppt/aturanCppt";
import { ditulisOleh } from "@/lib/cppt/penulisCatatan";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { toast } from "@/lib/ui/toastStore";
import ConfirmDialog from "@/components/master/ruangan/ConfirmDialog";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import {
  getCppt, addCppt, updateCppt, verifyCppt, flagCppt, deleteCppt, type CpptEntryDTO,
} from "@/lib/api/cppt/cppt";
import { fmtDate, todayISO } from "./cpptShared";
import { CpptComposer } from "./cppt/CpptComposer";
import { CpptHistory, type AksiCatatan } from "./cppt/CpptHistory";
import { buildPayload, dtoToEntry, entryToForm } from "./cppt/cpptForm";
import { DRAF_CPPT } from "./cppt/drafCppt";
import { RiwayatCatatan } from "./cppt/RiwayatCatatan";
import { useFormCppt } from "./cppt/useFormCppt";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CPPTTabProps {
  initialEntries: CPPTEntry[];
  showDate?: boolean;             // RI/Farmasi: entri demo baru diberi tanggal hari ini
  requiresVerification?: boolean;
  /** UUID kunjungan → mode DB (persist per-aksi ke medicalrecord.Cppt); selain itu demo lokal (mock). */
  kunjunganId?: string;
  defaultProfesi?: CPPTProfesi;
  /** Jenis catatan aktif saat tab dibuka. Default "SBAR" (pelaporan/komunikasi kondisi). */
  defaultJenis?: CPPTJenis;
}

interface TanyaBuang {
  judul: string;
  labelBuang: string;
  isian: string[];
  lanjut: () => void;
}

const SUDAH_BERUBAH =
  "Catatan ini berubah sejak dibuka, jadi belum disimpan. Isi terbaru sudah dimuat dan tulisan Anda tetap ada. Periksa, lalu simpan lagi.";

export default function CPPTTab({
  initialEntries, showDate = false, requiresVerification = false, kunjunganId, defaultProfesi, defaultJenis = "SBAR",
}: CPPTTabProps) {
  const isPersisted = !!kunjunganId && UUID_RE.test(kunjunganId);
  const { session, can } = useSession();
  const roles = session?.roles ?? [];
  const profesiAkun = profesiPenulis(session?.profesi, roles);
  const baseProfesi: CPPTProfesi = (!isPersisted && defaultProfesi) || profesiAkun;
  const catatan = useFormCppt(kunjunganId ?? "demo", { profesi: baseProfesi, jenis: defaultJenis });
  const { form: view, tertahan, selaraskan } = catatan;
  const editing = catatan.edit?.entri ?? null;
  const editingId = editing?.id ?? null;

  const [entries, setEntries] = useState<CPPTEntry[]>(isPersisted ? [] : [...initialEntries]);
  const [loading, setLoading] = useState(isPersisted);
  const [termuat, setTermuat] = useState(!isPersisted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [tanya, setTanya] = useState<TanyaBuang | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CPPTEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dilihatRiwayatnya, setDilihatRiwayatnya] = useState<CPPTEntry | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);

  const editTerhapus = termuat && editingId !== null && !entries.some((e) => e.id === editingId);
  const needsVerify = requiresVerification || view.jenis === "TBAK" || editing?.verified !== undefined;
  const serverVerifier = isPersisted ? (session?.namaTampil ?? null) : undefined;
  const pencatat = !isPersisted ? null
    : editing ? { nama: editing.penulis, profesi: editing.profesi }
    : { nama: session?.namaTampil ?? "akun Anda", profesi: profesiAkun };

  // ── Muat (mode DB) ──
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getCppt(kunjunganId!, ac.signal)
      .then((dto) => {
        const terbaru = dto.entries.map(dtoToEntry);
        setEntries(terbaru);
        setTermuat(true);
        selaraskan(terbaru);
      })
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError("Gagal memuat CPPT dari rekam medis");
      })
      .finally(() => { if (!ac.signal.aborted) setLoading(false); });
    return () => ac.abort();
  }, [kunjunganId, isPersisted, selaraskan]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  const reload = useCallback(async () => {
    if (!isPersisted) return;
    try {
      const terbaru = (await getCppt(kunjunganId!)).entries.map(dtoToEntry);
      setEntries(terbaru);
      selaraskan(terbaru);
    } catch { /* pertahankan state terakhir */ }
  }, [kunjunganId, isPersisted, selaraskan]);

  const flash = (id: string) => {
    setFlashId(id);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashId(null), 2200);
  };

  // ── Simpan ──
  const save = async () => {
    const wasEdit = !!editingId;
    if (isPersisted) {
      setBusy(true);
      setError(null);
      try {
        const dto: CpptEntryDTO = editing
          ? await updateCppt(kunjunganId!, editing.id, { ...buildPayload(view, "update"), expectedVersion: editing.version ?? 0 })
          : await kirimSekali(DRAF_CPPT.kunci(kunjunganId!), buildPayload(view), (isi, id) => addCppt(kunjunganId!, isi, id));
        const entry = dtoToEntry(dto);
        setEntries((prev) => (wasEdit ? prev.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...prev.filter((e) => e.id !== entry.id)]));
        catatan.tandaiTersimpan();
        flash(entry.id);
        toast.success(wasEdit ? "Perubahan catatan disimpan" : "Catatan CPPT disimpan");
      } catch (e) {
        if (berkode(e, "CONFLICT_VERSION")) {
          await reload();
          setError(SUDAH_BERUBAH);
        } else setError(`Belum tersimpan, isi form tetap utuh. ${pesanServer(e)}`);
      } finally {
        setBusy(false);
      }
      return;
    }

    // ── Mode demo (lokal) ──
    const waktu = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const isTbak = view.jenis === "TBAK";
    const content = {
      profesi: view.profesi,
      penulis: view.penulis.trim(),
      jenisCatatan: view.jenis,
      subjektif: isTbak ? undefined : view.subjektif.trim() || undefined,
      objektif: isTbak ? undefined : view.objektif.trim() || undefined,
      asesmen: isTbak ? undefined : view.asesmen.trim() || undefined,
      planning: isTbak ? undefined : view.planning.trim() || undefined,
      instruksi: view.instruksi.trim() || undefined,
      tbakPemberi: isTbak ? view.tbakPemberi.trim() : undefined,
      tbakMetode: isTbak ? view.tbakMetode : undefined,
      tbakTulis: isTbak ? view.tbakTulis : undefined,
      tbakBaca: isTbak ? view.tbakBaca : undefined,
      tbakKonfirmasi: isTbak ? view.tbakKonfirmasi : undefined,
    } satisfies Partial<CPPTEntry>;
    const id = editingId ?? `cppt-${Date.now()}`;
    if (editingId) {
      setEntries((prev) => prev.map((e) => e.id === editingId
        ? { ...e, waktu, ...content, ...(needsVerify && { verified: false, verifiedBy: undefined, verifiedAt: undefined }) }
        : e));
    } else {
      const created: CPPTEntry = {
        id, waktu, tanggal: showDate ? todayISO() : undefined,
        ...content,
        verified: needsVerify ? false : undefined, flagged: false,
      };
      setEntries((prev) => [created, ...prev]);
    }
    catatan.tandaiTersimpan();
    flash(id);
    toast.success(wasEdit ? "Perubahan catatan disimpan" : "Catatan CPPT disimpan", "Mode demo — tidak tersimpan ke rekam medis");
  };

  // ── Aksi kartu ──
  const runReplace = async (p: Promise<CpptEntryDTO>, gagal: string) => {
    setBusy(true);
    setError(null);
    try {
      const terbaru = dtoToEntry(await p);
      setEntries((prev) => prev.map((e) => (e.id === terbaru.id ? terbaru : e)));
      selaraskan([terbaru]);
    } catch (e) {
      setError(`${gagal}: ${pesanServer(e)}`);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const fokusForm = () => setFocusKey((k) => k + 1);

  const tanyaBila = (pertanyaan: TanyaBuang) => {
    if (pertanyaan.isian.length > 0) {
      setTanya(pertanyaan);
      return;
    }
    pertanyaan.lanjut();
    fokusForm();
  };

  const handleCopy = (e: CPPTEntry) =>
    tanyaBila({
      judul: "Ganti isi form dengan salinan?",
      labelBuang: "Ganti isi form",
      isian: [...tertahan.edit, ...tertahan.baru],
      lanjut: () => catatan.salin({ ...entryToForm(e), penulis: isPersisted ? "" : e.penulis }),
    });

  const handleEdit = (e: CPPTEntry) => {
    if (e.id === editingId) {
      fokusForm();
      return;
    }
    tanyaBila({
      judul: "Edit catatan lain?",
      labelBuang: "Buang perubahan",
      isian: tertahan.edit,
      lanjut: () => catatan.mulaiEdit(e),
    });
  };

  const handleCancelEdit = () =>
    tanyaBila({ judul: "Batal mengedit catatan?", labelBuang: "Buang perubahan", isian: tertahan.edit, lanjut: catatan.tutupEdit });

  const handleClear = () =>
    tanyaBila({ judul: "Kosongkan form CPPT?", labelBuang: "Kosongkan", isian: tertahan.baru, lanjut: catatan.kosongkan });

  const handleVerify = (id: string, verifiedBy: string, verifiedAt: string) => {
    if (isPersisted) {
      const versi = entries.find((e) => e.id === id)?.version ?? 0;
      void runReplace(verifyCppt(kunjunganId!, id, versi), "Gagal memverifikasi catatan");
      return;
    }
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, verified: true, verifiedBy, verifiedAt } : e)));
  };

  const handleFlag = (id: string) => {
    const next = !entries.find((e) => e.id === id)?.flagged;
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, flagged: next } : e))); // optimistik
    if (isPersisted) void runReplace(flagCppt(kunjunganId!, id, next), "Gagal menandai catatan");
  };

  const bolehKelola = (e: CPPTEntry, aksi: AksiCatatan) => {
    if (!isPersisted) return true;
    if (aksi === "tandai") return can("clinical.cppt", "update");
    if (aksi === "verifikasi") return can("clinical.cppt", "update") && bisaVerifikasi(roles);
    return ditulisOleh(e, session?.userId) && can("clinical.cppt", aksi);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const drop = () => {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      if (editingId === id) catatan.tutupEdit();
      setDeleteTarget(null);
    };
    if (!isPersisted) { drop(); return; }
    setDeleting(true);
    setError(null);
    try {
      await deleteCppt(kunjunganId!, id);
      drop();
      toast.success("Catatan CPPT dihapus");
    } catch (e) {
      setError(`Gagal menghapus catatan CPPT: ${pesanServer(e)}`);
      setDeleteTarget(null);
      await reload();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
        <CpptComposer
          form={view}
          onChange={catatan.ubah}
          editing={editing}
          pencatat={pencatat}
          needsVerify={needsVerify}
          saving={busy}
          ttvKunjunganId={isPersisted ? kunjunganId! : null}
          catatan={
            <>
              {catatan.lanjutan && (
                <LanjutanDraf
                  {...catatan.lanjutan}
                  namaData="Catatan ini"
                  judulBuang="Buang isian CPPT?"
                  isian={[...tertahan.edit, ...tertahan.baru]}
                  onUlang={catatan.kosongkan}
                />
              )}
              {editing?.verified && !editTerhapus && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-950">
                  Catatan ini sudah diverifikasi {editing.verifiedBy}. Bila isinya diubah, dokter perlu memverifikasinya lagi.
                </p>
              )}
              {editTerhapus && (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900">
                  Catatan ini sudah dihapus, jadi perubahannya tidak bisa disimpan. Salin tulisan yang masih diperlukan, lalu tekan Batal edit.
                </p>
              )}
            </>
          }
          onSave={() => void save()}
          onCancelEdit={handleCancelEdit}
          onClear={handleClear}
          focusKey={focusKey}
        />

        <CpptHistory
          entries={entries}
          loading={loading}
          busy={busy}
          error={error}
          onDismissError={() => setError(null)}
          editingId={editingId}
          flashId={flashId}
          requiresVerification={requiresVerification}
          serverVerifier={serverVerifier}
          bolehKelola={bolehKelola}
          onCopy={handleCopy}
          onEdit={handleEdit}
          onVerify={handleVerify}
          onFlag={handleFlag}
          onDelete={setDeleteTarget}
          onRiwayat={setDilihatRiwayatnya}
        />
      </div>

      {tanya && (
        <KonfirmasiBuang
          judul={tanya.judul}
          isian={tanya.isian}
          labelBuang={tanya.labelBuang}
          onBatal={() => setTanya(null)}
          onBuang={() => {
            tanya.lanjut();
            setTanya(null);
          }}
          onSesudahBuang={fokusForm}
        />
      )}

      {dilihatRiwayatnya && (
        <RiwayatCatatan kunjunganId={kunjunganId!} entri={dilihatRiwayatnya} onTutup={() => setDilihatRiwayatnya(null)} />
      )}

      {/* ── Konfirmasi hapus (soft-delete medico-legal) ── */}
      <ConfirmDialog
        open={!!deleteTarget}
        kindLabel="Catatan CPPT"
        name={deleteTarget ? `${deleteTarget.profesi} — ${deleteTarget.penulis}` : ""}
        kode={deleteTarget ? `${deleteTarget.tanggal ? `${fmtDate(deleteTarget.tanggal)}, ` : ""}${deleteTarget.waktu} · ${deleteTarget.jenisCatatan ?? "SOAP"}` : undefined}
        message={
          <>
            Catatan ini akan{" "}
            <span className="rounded-md bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-600 ring-1 ring-rose-100">dihapus</span>{" "}
            dari riwayat CPPT pasien dan tidak lagi tampil di rekam medis.
          </>
        }
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </MotionConfig>
  );
}
