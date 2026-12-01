"use client";

// Berkas klaim kecelakaan (kolom samping): dokumen siap cetak → pratinjau A4 (CetakSuratDialog);
// dokumen tahap lanjutan = keterangan kapan berlaku (belum dibuat otomatis).
//   KLL   → Surat keterangan kecelakaan (Jasa Raharja) · rincian biaya (dari Billing, menyusul)
//   Kerja → Form KK1 (laporan tahap I) · KK2 / KK3 (tahap lanjutan)

import { useState } from "react";
import { ClipboardCheck, Eye, FileText, Printer, ReceiptText, Stethoscope, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { CetakSuratDialog } from "./CetakSuratDialog";
import { SuratJRSheet, SuratKK1Sheet } from "./SuratKecelakaanSheets";
import type { KecelakaanDraft } from "./kecelakaanTypes";

type DocId = "jr" | "kk1";

interface Dok {
  id: string;
  judul: string;
  ket: string;
  ikon: LucideIcon;
  cetak?: DocId;
}

const DOKS: Record<"kll" | "kerja", Dok[]> = {
  kll: [
    { id: "jr", judul: "Surat keterangan kecelakaan", ket: "Untuk santunan Jasa Raharja", ikon: FileText, cetak: "jr" },
    { id: "biaya", judul: "Rincian biaya perawatan", ket: "Dari Billing setelah perawatan selesai", ikon: ReceiptText },
  ],
  kerja: [
    { id: "kk1", judul: "Form KK1 — laporan tahap I", ket: "Ke BPJS TK & Disnaker, maks 2×24 jam", ikon: FileText, cetak: "kk1" },
    { id: "kk2", judul: "Form KK2 — laporan tahap II", ket: "Setelah perawatan selesai / penetapan cacat", ikon: ClipboardCheck },
    { id: "kk3", judul: "Surat keterangan dokter (KK3)", ket: "Saat kontrol akhir oleh DPJP", ikon: Stethoscope },
  ],
};

const JUDUL: Record<DocId, { judul: string; ket: string }> = {
  jr: { judul: "Surat keterangan kecelakaan lalu lintas", ket: "Pratinjau A4 · santunan PT Jasa Raharja" },
  kk1: { judul: "Laporan kecelakaan kerja tahap I (KK1)", ket: "Pratinjau A4 · BPJS Ketenagakerjaan & Disnaker" },
};

export function CetakDokumenPanel({
  draft, patient, kunjungan, belumTersimpan,
}: {
  draft: KecelakaanDraft;
  patient: PatientMaster;
  kunjungan: KunjunganRecord;
  /** Ada perubahan belum disimpan → ingatkan (cetakan memakai isian di layar). */
  belumTersimpan: boolean;
}) {
  const [buka, setBuka] = useState<DocId | null>(null);
  const [terakhir, setTerakhir] = useState<DocId>("jr");
  if (draft.jenis === "lainnya") return null;

  const daftar = DOKS[draft.jenis];
  const aktif = buka ?? terakhir; // isi dipertahankan selama animasi tutup

  return (
    <Card className={`${KARTU} gap-2.5 rounded-xl p-4 shadow-xs`}>
      <div className="flex items-center gap-2">
        <Printer aria-hidden="true" className="size-3.5 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-900">Berkas klaim</h3>
      </div>
      <ul className="flex flex-col divide-y divide-slate-100">
        {daftar.map((d) => {
          const Ikon = d.ikon;
          const cetak = d.cetak;
          return (
            <li key={d.id} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
              <Ikon aria-hidden="true" className={cetak ? "mt-0.5 size-3.5 shrink-0 text-emerald-700" : "mt-0.5 size-3.5 shrink-0 text-slate-400"} />
              <div className="min-w-0 flex-1">
                <p className={cetak ? "text-xs font-medium text-slate-900" : "text-xs text-slate-600"}>{d.judul}</p>
                <p className="text-[11px] text-muted-foreground">{d.ket}</p>
              </div>
              {cetak ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    setTerakhir(cetak);
                    setBuka(cetak);
                  }}
                  className={SENTUH}
                >
                  <Eye aria-hidden="true" />
                  Pratinjau<span className="sr-only"> {d.judul}</span>
                </Button>
              ) : (
                <BadgeNada tone="slate">Menyusul</BadgeNada>
              )}
            </li>
          );
        })}
      </ul>
      {belumTersimpan && (
        <p className="text-[11px] text-amber-800">Pratinjau memakai isian di layar — simpan agar sama dengan data tersimpan.</p>
      )}

      <CetakSuratDialog
        open={buka !== null}
        onOpenChange={(v) => !v && setBuka(null)}
        judul={JUDUL[aktif].judul}
        keterangan={`${JUDUL[aktif].ket} · ${patient.name} · ${patient.noRM}`}
      >
        {aktif === "jr" ? (
          <SuratJRSheet draft={draft} patient={patient} kunjungan={kunjungan} />
        ) : (
          <SuratKK1Sheet draft={draft} patient={patient} kunjungan={kunjungan} />
        )}
      </CetakSuratDialog>
    </Card>
  );
}
