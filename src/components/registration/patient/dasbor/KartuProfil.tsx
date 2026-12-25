"use client";

// Kartu profil (kolom samping dasbor): data diri · kontak (tel:/mailto: + salin) · alamat KTP ·
// kontak darurat — semua terlihat langsung (modal "Info lengkap" lama tidak diperlukan lagi).
// Tombol "Ubah data" membuka UbahDataDialog; pasien demo (non-UUID) tidak tersimpan di server →
// tombol nonaktif dengan alasan tertaut.

import type { ReactNode } from "react";
import { Mail, Pencil, Phone, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { PatientMaster } from "@/lib/data";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import { cn } from "@/lib/ui/utils";
import { DRAF_UBAH } from "./ubahDataApi";

const TAUTAN = "rounded-sm text-slate-900 underline-offset-2 outline-none hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 py-1.5 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-slate-900 wrap-break-word">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function Seksi({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section aria-label={judul} className="border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
      <h3 className="mb-1 text-[11px] font-medium text-slate-600">{judul}</h3>
      {children}
    </section>
  );
}

export function KartuProfil({
  patient, onUbah, alasanTakBisaUbah,
}: {
  patient: PatientMaster;
  onUbah: () => void;
  /** null = boleh mengubah. */
  alasanTakBisaUbah: string | null;
}) {
  const adaIsian = useAdaDraf(DRAF_UBAH, patient.id);
  const kd = patient.kontakDarurat;
  const lahir = [patient.tempatLahir, patient.tanggalLahir].filter(Boolean).join(", ");
  const wilayah = [
    patient.kelurahan && `Kel. ${patient.kelurahan}`,
    patient.kecamatan && `Kec. ${patient.kecamatan}`,
    patient.kota,
    [patient.provinsi, patient.kodePos].filter(Boolean).join(" "),
  ].filter(Boolean).join(", ");
  const idAlasan = `profil-${patient.id}-alasan`;

  return (
    <Card className={cn(KARTU, "gap-3 rounded-xl p-4 shadow-xs")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Profil pasien</h2>
          <p className="text-[11px] text-muted-foreground">Periksa identitas sebelum melayani (SKP 1).</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={onUbah}
          disabled={!!alasanTakBisaUbah}
          aria-describedby={alasanTakBisaUbah ? idAlasan : undefined}
          className={cn(SENTUH, "shrink-0")}
        >
          <Pencil aria-hidden="true" />
          {adaIsian ? "Lanjutkan ubah data" : "Ubah data"}
          {adaIsian && <TandaDraf />}
        </Button>
      </div>
      {alasanTakBisaUbah && <p id={idAlasan} className="-mt-1 text-[11px] text-muted-foreground">{alasanTakBisaUbah}</p>}

      <div className="flex flex-col gap-3">
        <Seksi judul="Data diri">
          <dl className="divide-y divide-slate-50">
            <Baris label="Tempat, tgl lahir">{lahir}</Baris>
            <Baris label="Status perkawinan">{patient.statusPerkawinan}</Baris>
            <Baris label="Agama">{patient.agama}</Baris>
            <Baris label="Pendidikan">{patient.pendidikan}</Baris>
            <Baris label="Pekerjaan">{patient.pekerjaan}</Baris>
            <Baris label="Suku">{patient.suku}</Baris>
            <Baris label="Kewarganegaraan">{patient.kewarganegaraan}</Baris>
          </dl>
        </Seksi>

        <Seksi judul="Kontak">
          <dl className="divide-y divide-slate-50">
            <Baris label="No. HP">
              {patient.noHp && (
                <span className="inline-flex items-center gap-1">
                  <Phone aria-hidden="true" className="size-3 text-slate-400" />
                  <a href={`tel:${patient.noHp.replace(/[^\d+]/g, "")}`} className={cn(TAUTAN, "tabular-nums")}>{patient.noHp}</a>
                  <CopyValueButton value={patient.noHp} label="No. HP" />
                </span>
              )}
            </Baris>
            <Baris label="Email">
              {patient.email && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <Mail aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
                  <a href={`mailto:${patient.email}`} className={cn(TAUTAN, "truncate")}>{patient.email}</a>
                </span>
              )}
            </Baris>
          </dl>
        </Seksi>

        <Seksi judul="Alamat (KTP)">
          {patient.alamat || wilayah ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-800">
              {patient.alamat}
              {patient.alamat && wilayah && <br />}
              <span className="text-slate-600">{wilayah}</span>
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Belum diisi.</p>
          )}
        </Seksi>

        <Seksi judul="Kontak darurat">
          {kd?.nama ? (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50/70 px-3 py-2 ring-1 ring-amber-200/70 ring-inset">
              <Siren aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
              <div className="min-w-0 text-xs">
                <p className="font-medium text-slate-900">
                  {kd.nama}
                  {kd.hubungan && <span className="font-normal text-slate-600"> · {kd.hubungan}</span>}
                </p>
                {kd.noHp && (
                  <a href={`tel:${kd.noHp.replace(/[^\d+]/g, "")}`} className={cn(TAUTAN, "tabular-nums")}>{kd.noHp}</a>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Belum diisi.</p>
          )}
        </Seksi>
      </div>
    </Card>
  );
}
