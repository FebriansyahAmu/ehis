"use client";

// Dialog "Batal Selesai" (reopen) IGD/RI. Petugas memilih TUJUAN pembukaan agar penyelesaian
// berikutnya tidak membingungkan:
//   · Koreksi rekam medis (bawaan) — disposisi & waktu keluar TETAP; sesudah koreksi cukup tekan
//     "Selesaikan Kembali" (kunci ulang, tanpa isi ulang).
//   · Ubah data kepulangan — waktu keluar dikosongkan; disposisi ditetapkan ulang (form terisi
//     dari data lama).
// Waktu selesai pertama selalu tersimpan sebagai jejak audit. Klaim E-Klaim final/terkirim →
// konfirmasi wajib (EG-25, PeringatanKlaimReopen).

import { useId, useState } from "react";
import { CalendarClock, PencilLine, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import PeringatanKlaimReopen, { klaimDariGalat, useKlaimTerkait } from "@/components/shared/klaim/PeringatanKlaimReopen";
import RingkasanDisposisi from "./RingkasanDisposisi";
import { fmtWaktu, type DisposisiDTO, type ReopenMode } from "./selesaiShared";

const MODES: { id: ReopenMode; icon: IconComponent; judul: string; uraian: string; efek: string }[] = [
  {
    id: "koreksi",
    icon: PencilLine,
    judul: "Koreksi rekam medis",
    uraian: "Perbaiki diagnosa, tindakan, atau catatan. Data kepulangan tidak berubah.",
    efek: "Selesaikan kembali tanpa isi ulang",
  },
  {
    id: "ubah-pulang",
    icon: CalendarClock,
    judul: "Ubah data kepulangan",
    uraian: "Disposisi atau waktu keluar salah/berubah. Waktu keluar lama dikosongkan.",
    efek: "Isi ulang saat menyelesaikan",
  },
];

export default function BatalSelesaiDialog({
  kunjunganId,
  selesaiAt,
  disposisi,
  onSubmit,
  onClose,
}: {
  /** UUID kunjungan — untuk memeriksa klaim terkait (pasien demo: kosong). */
  kunjunganId?: string;
  selesaiAt: string | null;
  /** Data kepulangan yang tercatat — ditampilkan agar petugas tahu apa yang dipertahankan. */
  disposisi?: DisposisiDTO | null;
  onSubmit: (mode: ReopenMode, alasan: string, konfirmasiKlaim: boolean) => Promise<void> | void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<ReopenMode>("koreksi");
  const [alasan, setAlasan] = useState("");
  const [saving, setSaving] = useState(false);
  const uid = useId();
  const klaimState = useKlaimTerkait(kunjunganId);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [galatKonfirmasi, setGalatKonfirmasi] = useState<string | null>(null);

  async function submit() {
    if (saving || klaimState.memuat) return;
    if (klaimState.klaim?.perluKonfirmasi && !konfirmasi) {
      setGalatKonfirmasi("Centang konfirmasi di atas untuk membuka kembali rekam medis yang sudah diklaim.");
      document.getElementById(`${uid}-konfirmasi`)?.focus();
      return;
    }
    try {
      setSaving(true);
      await onSubmit(mode, alasan, konfirmasi);
      onClose();
    } catch (e) {
      // Toast oleh pemanggil; dialog tetap terbuka. Server menolak karena klaim final/terkirim →
      // tampilkan panel konfirmasi (status klaim bisa berubah sesudah dialog dibuka).
      const k = klaimDariGalat(e);
      if (k) klaimState.setKlaim(k);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent data-accent="amber" className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain p-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">Batal selesai — buka kembali rekam medis</DialogTitle>
          <DialogDescription className="text-xs">
            Waktu selesai pertama ({fmtWaktu(selesaiAt)}) tetap tercatat sebagai jejak audit.
          </DialogDescription>
        </DialogHeader>

        {disposisi && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-[11px] font-semibold text-slate-600">Data kepulangan tercatat</p>
            <RingkasanDisposisi disposisi={disposisi} waktuKeluar={selesaiAt} />
          </div>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-xs font-semibold text-slate-700">Tujuan membuka kembali</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {MODES.map((m) => {
              const Icon = m.icon;
              const pilih = mode === m.id;
              return (
                <label
                  key={m.id}
                  className={cn(
                    "flex cursor-pointer flex-col gap-1.5 rounded-lg border p-3 transition has-focus-visible:ring-2 has-focus-visible:ring-amber-300",
                    pilih ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
                  )}
                >
                  <input
                    type="radio"
                    name={`${uid}-mode`}
                    value={m.id}
                    checked={pilih}
                    onChange={() => setMode(m.id)}
                    className="sr-only"
                  />
                  <span className="flex items-center gap-2">
                    <span className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md",
                      pilih ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-500",
                    )}>
                      <Icon size={13} aria-hidden />
                    </span>
                    <span className="text-xs font-semibold text-slate-800">{m.judul}</span>
                  </span>
                  <span className="text-[11px] leading-snug text-slate-600">{m.uraian}</span>
                  <span className={cn(
                    "w-fit rounded px-1.5 py-0.5 text-[10px] font-medium",
                    pilih ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600",
                  )}>
                    {m.efek}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <PeringatanKlaimReopen
          id={uid}
          klaim={klaimState.klaim}
          memuat={klaimState.memuat}
          konfirmasi={konfirmasi}
          onKonfirmasi={(v) => {
            setKonfirmasi(v);
            if (v) setGalatKonfirmasi(null);
          }}
          galat={galatKonfirmasi}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-alasan`} className="text-xs font-semibold text-slate-700">
            Alasan <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <textarea
            id={`${uid}-alasan`}
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={2}
            placeholder="mis. koreksi kode diagnosa, tambahan tindakan, salah waktu pulang…"
            className="w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-xs outline-none transition focus:border-amber-300 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <DialogFooter className="border-t border-slate-100 pt-3">
          <Button variant="outline" size="xs" onClick={onClose} disabled={saving} autoFocus>
            Batal
          </Button>
          <Button
            size="xs"
            onClick={submit}
            disabled={saving}
            className="bg-amber-600 text-white hover:bg-amber-700"
          >
            <RotateCcw className={cn(saving && "animate-spin")} />
            {saving ? "Membuka…" : "Buka kembali"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
