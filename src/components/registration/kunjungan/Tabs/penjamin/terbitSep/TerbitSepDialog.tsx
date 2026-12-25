"use client";

import { MotionConfig } from "framer-motion";
import { ArrowLeft, ArrowRight, FileCheck } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { SUMBER_RUJUKAN_LABEL } from "@/components/registration/patient/modals/daftar-kunjungan/config";
import { PenandaLangkah } from "@/components/registration/patient/modals/daftar-kunjungan/PenandaLangkah";
import { StepRujukan } from "@/components/registration/patient/modals/daftar-kunjungan/StepRujukan";
import { rujukanLengkap } from "@/components/registration/patient/modals/daftar-kunjungan/validasiDaftar";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useSessionOptional } from "@/contexts/SessionContext";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { Catatan } from "../../kecelakaan/kecelakaanShared";
import type { BpjsData } from "../../sep/sepTypes";
import { namaDpjp, useDpjpBpjs } from "../../updateSep/PilihDpjp";
import { groupDigits } from "../penjaminConfig";
import { IsianSepBaru } from "./IsianSepBaru";
import { gantiDiagnosa, pakaiSkdp, saranDiagnosa, ubahMedanSep } from "./isianSep";
import { diagnosaKunjungan } from "./isianTerbitSep";
import { PeriksaSep } from "./PeriksaSep";
import { PesanGagalKirim, PesanSepDitolak } from "./PesanKirim";
import { KLS_HAK, LANGKAH_LABEL, ringkasanSep, validasiSep } from "./terbitSepTypes";
import { useTerbitSep, type Penerbitan } from "./useTerbitSep";

function Kepala({ p }: { p: Penerbitan }) {
  const { patient, kunjungan, peserta } = p.konteks;

  return (
    <DialogHeader className="gap-2 border-b border-slate-100 px-5 pt-5 pb-3 text-left">
      <DialogTitle className="text-base">Terbitkan SEP</DialogTitle>
      <DialogDescription className="text-xs">
        {patient.name} · <span className="tabular-nums">{kunjungan.noKunjungan}</span> · {p.unit}
      </DialogDescription>
      <div className="flex flex-wrap items-center gap-1.5">
        <BadgeNada tone="emerald" titik>{peserta.status === "Aktif" ? "Peserta aktif" : "Tidak aktif"}</BadgeNada>
        <BadgeNada tone="slate" className="tabular-nums">{groupDigits(peserta.noKartu)}</BadgeNada>
        <BadgeNada tone="slate">{peserta.jenis} · {KLS_HAK[p.isian.sep.klsRawatHak] ?? peserta.kelas}</BadgeNada>
      </div>
      <PenandaLangkah
        id={p.b}
        nama="Langkah penerbitan SEP"
        langkah={p.langkah}
        label={LANGKAH_LABEL}
        aktifIdx={p.nav.posisi}
        terkunci={p.mengirim}
        onKe={(l) => p.keLangkah(l)}
      />
    </DialogHeader>
  );
}

function JudulLangkah({ p }: { p: Penerbitan }) {
  const { kini, posisi, judulRef } = p.nav;

  return (
    <h3 ref={judulRef} tabIndex={-1} className="mb-3 text-sm font-semibold text-slate-900 outline-none">
      {LANGKAH_LABEL[kini]}
      <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
        · langkah {posisi + 1} dari {p.langkah.length}
      </span>
    </h3>
  );
}

function Pemberitahuan({ p }: { p: Penerbitan }) {
  return (
    <>
      {p.tolak && (
        <PesanSepDitolak
          tolak={p.tolak}
          sibuk={p.mengirim}
          labelTanpaSep="Simpan tanpa SEP"
          onTanpaSep={() => void p.kirim(true)}
          onPerbaiki={p.lupakanTolak}
        >
          &ldquo;Simpan tanpa SEP&rdquo; tetap mengganti penjamin ke BPJS; SEP diterbitkan nanti.
        </PesanSepDitolak>
      )}
      {p.galat && <PesanGagalKirim judul="Gagal menyimpan" pesan={p.galat} sibuk={p.mengirim} onUlang={() => void p.kirim()} />}
    </>
  );
}

function IsiLangkah({ p }: { p: Penerbitan }) {
  const { patient, kunjungan, peserta } = p.konteks;
  const { rujukan, diag, sep } = p.isian;
  const { daftar, galat } = useDpjpBpjs();
  const rawatJalan = p.unit === "Rawat Jalan";
  const sumber = SUMBER_RUJUKAN_LABEL[rujukan.source];

  switch (p.nav.kini) {
    case "rujukan":
      return (
        <div className="flex flex-col gap-3">
          {p.coba.rujukan && !rujukanLengkap(rujukan) && (
            <Catatan nada="rose" peran="alert">Pilih rujukan dan diagnosanya dulu sebelum lanjut.</Catatan>
          )}
          <StepRujukan
            patientId={patient.id}
            noBpjs={peserta.noKartu || patient.penjamin.nomor || "—"}
            rujukan={rujukan}
            setRujukan={(nilai) => p.ubah((lama) => ({ ...lama, rujukan: nilai }))}
          />
        </div>
      );
    case "sep":
      return (
        <IsianSepBaru
          b={p.b}
          unit={p.unit}
          draft={sep}
          set={(medan, nilai) => p.ubah((lama) => ubahMedanSep(lama, medan, nilai))}
          galat={p.coba.sep ? validasiSep(sep, p.unit) : {}}
          diag={diag}
          onDiag={(nilai) => p.ubah((lama) => gantiDiagnosa(lama, nilai))}
          saran={saranDiagnosa(rujukan, diagnosaKunjungan(kunjungan), "kunjungan ini")}
          dpjp={daftar}
          dpjpGalat={galat}
          rujukanRingkas={rawatJalan ? { noRujukan: rujukan.noRujukan, sumber } : null}
          onGantiRujukan={rawatJalan ? () => p.keLangkah("rujukan") : undefined}
          patientId={patient.id}
          noRM={patient.noRM}
          kunjunganId={kunjungan.id}
          onPickSkdp={(surat) => p.ubah((lama) => pakaiSkdp(lama, surat))}
        />
      );
    case "periksa":
      return (
        <PeriksaSep
          grup={ringkasanSep(sep, p.unit, {
            diag,
            namaDpjp: sep.dpjpLayan ? namaDpjp(daftar, sep.dpjpLayan) : "",
            noRujukan: rujukan.noRujukan,
            sumberRujukan: sumber,
          })}
          draft={sep}
          noSepLama={kunjungan.noSEP}
          onUbah={() => p.keLangkah("sep")}
        />
      );
  }
}

function Kaki({ p, onTutup }: { p: Penerbitan; onTutup: () => void }) {
  const pertama = p.nav.posisi === 0;

  return (
    <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3 sm:justify-between">
      <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">
        {p.jumlahGalat > 0 ? (
          <span className="font-medium text-rose-700">{p.jumlahGalat} isian perlu diperbaiki</span>
        ) : p.unit === "Rawat Inap" ? (
          "Rawat inap wajib memakai No. SPRI."
        ) : (
          "Tanggal SEP mengikuti hari pelayanan."
        )}
      </p>
      <div className="flex items-center gap-1.5">
        <Button type="button" variant="ghost" size="xs" onClick={pertama ? onTutup : p.kembali} disabled={p.mengirim} className={SENTUH}>
          {!pertama && <ArrowLeft aria-hidden="true" />}
          {pertama ? "Tutup" : "Kembali"}
        </Button>
        {p.nav.kini === "periksa" ? (
          <Button type="button" size="xs" onClick={() => void p.kirim()} disabled={p.mengirim} className={SENTUH}>
            {p.mengirim ? <Spinner /> : <FileCheck aria-hidden="true" />}
            {p.mengirim ? "Mengirim…" : "Terbitkan SEP"}
          </Button>
        ) : (
          <Button type="button" size="xs" onClick={p.lanjut} className={SENTUH}>
            Lanjut
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </DialogFooter>
  );
}

export function TerbitSepDialog({
  open, onOpenChange, patient, kunjungan, peserta, onTerbit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: PatientMaster;
  kunjungan: KunjunganRecord;
  peserta: BpjsData;
  onTerbit: (dto: KunjunganDTO) => void;
}) {
  const petugas = useSessionOptional()?.session?.namaTampil ?? "Operator Loket";
  const p = useTerbitSep({
    patient,
    kunjungan,
    peserta,
    petugas,
    onTerbit: (dto) => {
      onTerbit(dto);
      onOpenChange(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={(buka) => !p.mengirim && onOpenChange(buka)}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!p.mengirim}
        onEscapeKeyDown={(e) => p.mengirim && e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
      >
        <MotionConfig reducedMotion="user">
          <Kepala p={p} />
          <div className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/60 px-5 py-4">
            <JudulLangkah p={p} />
            <Pemberitahuan p={p} />
            <IsiLangkah p={p} />
          </div>
          <Kaki p={p} onTutup={() => onOpenChange(false)} />
        </MotionConfig>
      </DialogContent>
    </Dialog>
  );
}
