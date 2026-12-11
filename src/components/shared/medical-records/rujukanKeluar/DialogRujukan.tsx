"use client";

// Dua dialog konfirmasi tab Rujukan Keluar: Terbitkan (ringkasan + dampak ke BPJS) dan Batalkan
// (alasan dampak: JKN → rujukan dihapus juga di V-Claim). Tombol kecil, fokus awal di tombol aman.

import { Ban, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { RujukanEksternalDTO, RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { JNS_PELAYANAN, TIPE_RUJUKAN, fmtTgl, type IsianRujukan } from "./rujukanKeluarShared";

function Ringkas({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 text-xs">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 font-medium text-slate-800">{children}</dd>
    </div>
  );
}

export function KonfirmasiTerbit({ open, onOpenChange, konteks, isian, onYa, sibuk }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  konteks: RujukanKonteksDTO;
  isian: IsianRujukan;
  onYa: () => void;
  sibuk: boolean;
}) {
  const jkn = konteks.jenis === "jkn";
  const diag = konteks.diagnosa.find((d) => d.kode === isian.diagKode);
  return (
    <Dialog open={open} onOpenChange={(o) => !sibuk && onOpenChange(o)}>
      <DialogContent data-accent="sky" className="max-w-md gap-3 p-5">
        <DialogHeader>
          <DialogTitle className="text-sm">{jkn ? "Terbitkan rujukan lewat V-Claim?" : "Terbitkan surat rujukan?"}</DialogTitle>
          <DialogDescription className="text-xs">
            {jkn
              ? "Rujukan dikirim ke BPJS dan mendapat No. Rujukan resmi. Perubahan sesudahnya harus lewat pembatalan."
              : "Surat rujukan RS diterbitkan dengan nomor internal dan bisa langsung dicetak."}
          </DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-1 rounded-md bg-slate-50 p-3 ring-1 ring-slate-200">
          <Ringkas label="Pasien">{konteks.peserta.nama}</Ringkas>
          <Ringkas label="Faskes tujuan">{isian.tujuan?.nama}{isian.tujuan?.kode ? <span className="ml-1 tabular-nums text-slate-500">({isian.tujuan.kode})</span> : null}</Ringkas>
          {isian.tipeRujukan !== "2" && isian.poli?.nama && <Ringkas label="Poli">{isian.poli.nama}</Ringkas>}
          <Ringkas label="Jenis">{TIPE_RUJUKAN.find((t) => t.v === isian.tipeRujukan)?.label} · {JNS_PELAYANAN.find((p) => p.v === isian.jnsPelayanan)?.label}</Ringkas>
          <Ringkas label="Diagnosa">{diag ? `${diag.kode} · ${diag.nama}` : "—"}</Ringkas>
          <Ringkas label="Tanggal">{fmtTgl(isian.tglRujukan)} → rencana {fmtTgl(isian.tglRencana)}</Ringkas>
          {jkn && <Ringkas label="No. SEP"><span className="tabular-nums">{konteks.sep?.noSep}</span></Ringkas>}
        </dl>
        <DialogFooter className="gap-2 sm:gap-1.5">
          <Button type="button" variant="outline" size="xs" onClick={() => onOpenChange(false)} disabled={sibuk} autoFocus>
            Periksa lagi
          </Button>
          <Button type="button" size="xs" onClick={onYa} disabled={sibuk}>
            {sibuk ? <Loader2 aria-hidden className="animate-spin" /> : <Send aria-hidden />}
            {sibuk ? "Menerbitkan…" : "Ya, terbitkan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function KonfirmasiBatal({ target, onOpenChange, onYa, sibuk }: {
  target: RujukanEksternalDTO | null;
  onOpenChange: (o: boolean) => void;
  onYa: () => void;
  sibuk: boolean;
}) {
  const jkn = target?.detail.jenis === "jkn";
  return (
    <Dialog open={!!target} onOpenChange={(o) => !sibuk && onOpenChange(o)}>
      <DialogContent className="max-w-md gap-3 p-5">
        <DialogHeader>
          <DialogTitle className="text-sm">Batalkan surat rujukan?</DialogTitle>
          <DialogDescription className="text-xs">
            <span className="font-semibold tabular-nums text-slate-800">{target?.nomor}</span> ke {target?.detail.tujuanRujukan.nama}.{" "}
            {jkn
              ? "Rujukan juga dihapus di V-Claim BPJS dan tidak bisa dipakai faskes tujuan untuk menerbitkan SEP."
              : "Surat ditandai batal dan tidak tampil lagi. Arsip tetap tersimpan."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-1.5">
          <Button type="button" variant="outline" size="xs" onClick={() => onOpenChange(false)} disabled={sibuk} autoFocus>
            Jangan batalkan
          </Button>
          <Button type="button" variant="destructive" size="xs" onClick={onYa} disabled={sibuk}>
            {sibuk ? <Loader2 aria-hidden className="animate-spin" /> : <Ban aria-hidden />}
            {sibuk ? "Membatalkan…" : "Ya, batalkan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
