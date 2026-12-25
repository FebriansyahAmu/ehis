"use client";

// Dialog "Selesaikan Kembali" — sesudah Batal Selesai untuk koreksi. Data kepulangan yang sudah
// tercatat (disposisi, waktu keluar, kondisi) dipakai lagi; petugas cukup memastikan lalu mengunci.
// Mengganti data kepulangan = lewat tab Pasien Pulang (form lengkap), bukan di sini.

import { useState } from "react";
import { Lock, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { PeringatanDraf } from "@/components/shared/draf/PeringatanDraf";
import RingkasanDisposisi from "./RingkasanDisposisi";
import type { DisposisiDTO } from "./selesaiShared";

export default function KunciUlangDialog({
  patientName,
  kunjunganId,
  disposisi,
  selesaiAt,
  onSubmit,
  onClose,
  onGantiData,
}: {
  patientName: string;
  kunjunganId: string;
  disposisi: DisposisiDTO | null;
  selesaiAt: string | null;
  onSubmit: () => Promise<void>;
  onClose: () => void;
  /** Buka tab Pasien Pulang untuk mengganti data kepulangan (opsional). */
  onGantiData?: () => void;
}) {
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    try {
      setSaving(true);
      await onSubmit();
      onClose();
    } catch {
      /* toast oleh pemanggil; dialog tetap terbuka */
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent data-accent="emerald" className="gap-4 p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Selesaikan kembali kunjungan</DialogTitle>
          <DialogDescription className="text-xs">
            {patientName} — data kepulangan di bawah sudah tercatat dan akan dipakai lagi.
            Tidak perlu mengisi ulang.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          {disposisi ? (
            <RingkasanDisposisi disposisi={disposisi} waktuKeluar={selesaiAt} />
          ) : (
            <p className="text-xs text-slate-500">Memuat data kepulangan…</p>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Data kepulangan salah?{" "}
          {onGantiData ? (
            <button
              type="button"
              onClick={() => { onClose(); onGantiData(); }}
              className="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
            >
              Ganti di tab Pasien Pulang
            </button>
          ) : (
            <>Ganti lewat tab <b>Pasien Pulang</b></>
          )}
          {" "}— isian baru menggantikan data ini.
        </p>

        <PeringatanDraf subjek={kunjunganId} />

        <DialogFooter className="border-t border-slate-100 pt-3">
          <Button variant="outline" size="xs" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            size="xs"
            onClick={submit}
            disabled={saving}
            autoFocus
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {saving ? <RotateCcw className="animate-spin" /> : <Lock />}
            {saving ? "Mengunci…" : "Selesaikan & kunci"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
