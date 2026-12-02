"use client";

// Panel Jaminan — jaminan utama pasien (mengikuti kunjungan terakhir) + SEP terbaru (salin) +
// tautan ke kunjungan untuk mengubahnya. Jaminan TIDAK diubah di dasbor: penjamin melekat pada
// kunjungan (tab Ubah Penjamin di detail kunjungan) atau ditetapkan saat pendaftaran kunjungan.

import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { PatientMaster } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { Catatan } from "../../kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { PENJAMIN_TAMPIL, kunjunganAktif } from "./dasborShared";

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-0.5 text-xs font-medium text-slate-900 tabular-nums wrap-break-word">{children}</dd>
    </div>
  );
}

export function PanelJaminan({ patient }: { patient: PatientMaster }) {
  const pj = patient.penjamin;
  const tampil = PENJAMIN_TAMPIL[pj.tipe] ?? { label: pj.tipe, tone: "slate" as const };
  const sepTerbaru = pj.noSEP ?? patient.riwayatKunjungan.find((k) => k.noSEP)?.noSEP;
  const kunjSep = patient.riwayatKunjungan.find((k) => k.noSEP === sepTerbaru);
  const sasaran = kunjunganAktif(patient) ?? patient.riwayatKunjungan[0];
  const umum = pj.tipe === "Umum";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-lg p-3 ring-1 ring-slate-200/80 ring-inset">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-4 text-emerald-700" />
          <h3 className="text-sm font-semibold text-slate-900">{pj.nama?.trim() || tampil.label}</h3>
          <BadgeNada tone={tampil.tone}>{tampil.label}</BadgeNada>
        </div>
        {umum ? (
          <p className="text-xs text-muted-foreground">Pasien membayar sendiri sesuai tarif umum RS.</p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @lg:grid-cols-4">
            <Baris label={pj.tipe.startsWith("BPJS") ? "No. kartu" : "No. peserta"}>{pj.nomor || "—"}</Baris>
            <Baris label="Hak kelas">{pj.kelas ? `Kelas ${pj.kelas}` : "—"}</Baris>
            <Baris label="Berlaku sampai">{pj.berlakuSampai || "—"}</Baris>
            {pj.noPolis && <Baris label="No. polis">{pj.noPolis}</Baris>}
          </dl>
        )}
      </div>

      {sepTerbaru && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-emerald-50/70 p-3 ring-1 ring-emerald-200 ring-inset">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-emerald-900">SEP terbaru{kunjSep ? ` · ${kunjSep.unit}, ${kunjSep.tanggal}` : ""}</p>
            <p className="flex items-center gap-0.5 text-sm font-semibold tracking-wide text-emerald-950 tabular-nums">
              {sepTerbaru}
              <CopyValueButton value={sepTerbaru} label="No. SEP" />
            </p>
          </div>
          {kunjSep?.detailPath && (
            <Button asChild variant="ghost" size="xs" className={cn(SENTUH, "shrink-0 text-emerald-800 hover:bg-emerald-100")}>
              <Link href={kunjSep.detailPath}>
                Kunjungan SEP
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      )}

      <Catatan
        nada="sky"
        aksi={
          sasaran?.detailPath && (
            <Button asChild variant="outline" size="xs" className={cn(SENTUH, "shrink-0 bg-white")}>
              <Link href={sasaran.detailPath}>
                Ubah di kunjungan
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          )
        }
      >
        Jaminan utama mengikuti kunjungan terakhir. Untuk mengganti penjamin atau menerbitkan SEP, buka detail kunjungan → tab
        Ubah Penjamin.
      </Catatan>
    </div>
  );
}
