"use client";

// Dialog konfirmasi tab Informed Consent: Simpan (ringkasan + dampak: formulir tidak bisa diubah)
// dan Hapus (entered-in-error, arsip tetap tersimpan). Tombol kecil, fokus awal di tombol aman.

import { Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { HUBUNGAN_SENDIRI } from "@/lib/informed-consent/aturanIc";
import type { InformedConsentDTO } from "@/lib/api/informedConsent/informedConsent";
import { cn } from "@/lib/ui/utils";
import type { ICPatient, IsianIc } from "./icForm";

function Ringkas({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 text-xs">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 font-medium text-slate-800">{children}</dd>
    </div>
  );
}

export function KonfirmasiSimpan({ open, onOpenChange, isian, patient, onYa, sibuk }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  isian: IsianIc;
  patient: ICPatient;
  onYa: () => void;
  sibuk: boolean;
}) {
  const menolak = isian.keputusan === "menolak";
  const sendiri = isian.penandaHubungan === HUBUNGAN_SENDIRI;
  const ttd = Object.keys(isian.ttd).length;
  return (
    <Dialog open={open} onOpenChange={(o) => !sibuk && onOpenChange(o)}>
      <DialogContent data-accent="sky" className="max-w-md gap-3 p-5">
        <DialogHeader>
          <DialogTitle className="text-sm">{menolak ? "Catat penolakan tindakan?" : "Simpan persetujuan tindakan?"}</DialogTitle>
          <DialogDescription className="text-xs">
            Formulir tersimpan di rekam medis dan tidak bisa diubah. Kesalahan diperbaiki dengan menghapus lalu membuat formulir baru.
          </DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-1 rounded-md bg-slate-50 p-3 ring-1 ring-slate-200">
          <Ringkas label="Pasien">{patient.name} <span className="tabular-nums text-slate-500">· {patient.noRM}</span></Ringkas>
          <Ringkas label="Tindakan">{isian.tindakan.nama}</Ringkas>
          <Ringkas label="Dokter">{isian.dokterPelaksana}</Ringkas>
          <Ringkas label="Pemberi persetujuan">{sendiri ? `${patient.name} (pasien sendiri)` : `${isian.penandaNama} (${isian.penandaHubungan})`}</Ringkas>
          <Ringkas label="Keputusan">
            <span className={cn("rounded px-1.5 py-0.5 text-[11px]", menolak ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800")}>
              {menolak ? "Menolak" : "Setuju"}
            </span>
          </Ringkas>
          <Ringkas label="Saksi">{isian.saksiPetugas}{isian.saksiPasien ? ` · ${isian.saksiPasien}` : ""}</Ringkas>
          <Ringkas label="Tanda tangan">{ttd ? `${ttd} di layar` : "Semua di cetakan"}</Ringkas>
        </dl>
        <DialogFooter className="gap-2 sm:gap-1.5">
          <Button type="button" variant="outline" size="xs" onClick={() => onOpenChange(false)} disabled={sibuk} autoFocus>
            Periksa lagi
          </Button>
          <Button
            type="button" size="xs" onClick={onYa} disabled={sibuk}
            className={menolak ? "bg-red-700 text-white hover:bg-red-800" : undefined}
          >
            {sibuk ? <Loader2 aria-hidden className="animate-spin" /> : <Save aria-hidden />}
            {sibuk ? "Menyimpan…" : menolak ? "Ya, catat penolakan" : "Ya, simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function KonfirmasiHapus({ target, onOpenChange, onYa, sibuk }: {
  target: InformedConsentDTO | null;
  onOpenChange: (o: boolean) => void;
  onYa: () => void;
  sibuk: boolean;
}) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !sibuk && onOpenChange(o)}>
      <DialogContent className="max-w-md gap-3 p-5">
        <DialogHeader>
          <DialogTitle className="text-sm">Hapus formulir ini?</DialogTitle>
          <DialogDescription className="text-xs">
            <span className="font-semibold tabular-nums text-slate-800">{target?.noFormulir}</span> · {target?.tindakanNama}.
            {" "}Formulir ditandai salah input dan tidak tampil lagi; arsipnya tetap tersimpan untuk audit.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-1.5">
          <Button type="button" variant="outline" size="xs" onClick={() => onOpenChange(false)} disabled={sibuk} autoFocus>
            Jangan hapus
          </Button>
          <Button type="button" variant="destructive" size="xs" onClick={onYa} disabled={sibuk}>
            {sibuk ? <Loader2 aria-hidden className="animate-spin" /> : <Trash2 aria-hidden />}
            {sibuk ? "Menghapus…" : "Ya, hapus"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
