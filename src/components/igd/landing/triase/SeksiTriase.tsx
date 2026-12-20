"use client";

// Bagian isian form Triase: Kedatangan · Keluhan · Primary survey ABCDE (+ kesan & tindakan awal).
// Tiap bagian = <section> berjudul dengan penanda lengkap; huruf ABCDE di kartu permukaan netral
// (tanpa garis aksen warna-warni) agar sorotan rose hanya muncul pada temuan mengancam jiwa.

import type { ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Centang, Medan, Pilihan } from "./PilihanTriase";
import { OPSI, idIsian, type Bagian, type FormTriase, type Kunci, type SetForm } from "./triaseForm";

export interface SeksiProps {
  f: FormTriase;
  set: SetForm;
  galat: Partial<Record<Kunci, string>>;
  disabled?: boolean;
}

export function KepalaBagian({ id, no, judul, ket, lengkap }: { id: Bagian; no: number; judul: string; ket?: string; lengkap: boolean }) {
  return (
    <div className="mb-3 flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors",
          lengkap ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600",
        )}
      >
        {lengkap ? <CircleCheck className="size-3.5" /> : no}
      </span>
      <div className="min-w-0">
        <h3 id={`bagian-${id}-judul`} className="text-[13px] font-semibold text-slate-900">
          {judul}
          {lengkap && <span className="sr-only"> (lengkap)</span>}
        </h3>
        {ket && <p className="text-[11px] text-slate-500">{ket}</p>}
      </div>
    </div>
  );
}

const pilihan = (p: SeksiProps, k: Kunci, label: string, opsi: readonly string[], wajib = false, className?: string) => (
  <Pilihan
    id={idIsian(k)}
    label={label}
    opsi={opsi}
    value={p.f[k] as string}
    onChange={(v) => p.set(k, v as never)}
    wajib={wajib}
    galat={p.galat[k]}
    disabled={p.disabled}
    className={className}
  />
);

const medan = (p: SeksiProps, k: Kunci, label: string, opt: { wajib?: boolean; placeholder?: string; banyakBaris?: boolean; className?: string; hint?: string } = {}) => (
  <Medan
    id={idIsian(k)}
    label={label}
    value={p.f[k] as string}
    onChange={(v) => p.set(k, v as never)}
    galat={p.galat[k]}
    disabled={p.disabled}
    {...opt}
  />
);

const centang = (p: SeksiProps, k: "gejalaPenyerta" | "suaraNapasAbnormal" | "tindakanTriase", label: string, opsi: readonly string[], className?: string) => (
  <Centang id={idIsian(k)} label={label} opsi={opsi} values={p.f[k]} onChange={(v) => p.set(k, v)} disabled={p.disabled} className={className} />
);

export function SeksiKedatangan(p: SeksiProps & { lengkap: boolean }) {
  return (
    <section id="bagian-kedatangan" aria-labelledby="bagian-kedatangan-judul" className="scroll-mt-3">
      <KepalaBagian id="kedatangan" no={1} judul="Kedatangan" ket="Cara pasien tiba dan kondisi saat tiba di IGD" lengkap={p.lengkap} />
      <div className="grid gap-3 @2xl:grid-cols-2">
        {pilihan(p, "caraMasuk", "Cara masuk", OPSI.caraMasuk, true)}
        {pilihan(p, "kondisiTiba", "Kondisi saat tiba", OPSI.kondisiTiba, true)}
      </div>
    </section>
  );
}

export function SeksiKeluhan(p: SeksiProps & { lengkap: boolean }) {
  return (
    <section id="bagian-keluhan" aria-labelledby="bagian-keluhan-judul" className="scroll-mt-3">
      <KepalaBagian id="keluhan" no={2} judul="Keluhan" ket="Anamnesis singkat — cukup untuk menentukan prioritas" lengkap={p.lengkap} />
      <div className="grid gap-3">
        {medan(p, "keluhanUtama", "Keluhan utama", { wajib: true, banyakBaris: true, placeholder: "Mis. nyeri dada kiri menjalar ke lengan, sesak sejak pagi" })}
        <div className="grid gap-3 @2xl:grid-cols-2">
          {medan(p, "onset", "Onset", { wajib: true, placeholder: "Mis. 2 jam SMRS, mendadak" })}
          {medan(p, "lokasiKeluhan", "Lokasi keluhan", { placeholder: "Mis. dada substernal" })}
        </div>
        <div className="grid gap-3 @2xl:grid-cols-2">
          {pilihan(p, "skalaBerat", "Skala berat", OPSI.skalaBerat)}
          {pilihan(p, "kualitasKeluhan", "Kualitas keluhan", OPSI.kualitasKeluhan)}
        </div>
        {centang(p, "gejalaPenyerta", "Gejala penyerta", OPSI.gejalaPenyerta)}
        <div className="grid gap-3 @2xl:grid-cols-3">
          {medan(p, "faktorPemberat", "Faktor pemberat", { placeholder: "Aktivitas, berbaring…" })}
          {medan(p, "faktorPeringan", "Faktor peringan", { placeholder: "Istirahat, obat…" })}
          {medan(p, "riwayatSerupa", "Riwayat keluhan serupa", { placeholder: "Pernah? Kapan?" })}
        </div>
      </div>
    </section>
  );
}

function KartuHuruf({ huruf, judul, children, kritis }: { huruf: string; judul: string; children: ReactNode; kritis: boolean }) {
  return (
    <div className={cn("@container rounded-xl bg-slate-50/80 p-3 ring-1 ring-slate-200/70 ring-inset transition-colors", kritis && "bg-rose-50/70 ring-rose-300")}>
      <p className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-slate-800">
        <span aria-hidden="true" className={cn("flex size-5 items-center justify-center rounded-md text-[11px] font-bold", kritis ? "bg-rose-600 text-white" : "bg-white text-slate-700 shadow-xs")}>
          {huruf}
        </span>
        {judul}
        {kritis && <span className="ml-auto text-[10px] font-semibold text-rose-700">Mengancam jiwa</span>}
      </p>
      <div className="grid gap-3">{children}</div>
    </div>
  );
}

export function SeksiSurvey(p: SeksiProps & { lengkap: boolean }) {
  const f = p.f;
  return (
    <section id="bagian-survey" aria-labelledby="bagian-survey-judul" className="scroll-mt-3">
      <KepalaBagian id="survey" no={3} judul="Primary survey ABCDE" ket="Temuan pada A–D menghasilkan saran level di bagian Keputusan" lengkap={p.lengkap} />
      <div className="grid gap-2.5 @3xl:grid-cols-2">
        <KartuHuruf huruf="A" judul="Airway — jalan napas" kritis={f.airwayStatus === "Tersumbat Total"}>
          {pilihan(p, "airwayStatus", "Status", OPSI.airwayStatus, true)}
          {centang(p, "suaraNapasAbnormal", "Suara napas abnormal", OPSI.suaraNapasAbnormal)}
        </KartuHuruf>
        <KartuHuruf huruf="B" judul="Breathing — pernapasan" kritis={f.breathingQuality === "Tidak Bernapas"}>
          {pilihan(p, "breathingQuality", "Kualitas napas", OPSI.breathingQuality, true)}
          <div className="grid gap-3 @sm:grid-cols-3">
            {pilihan(p, "pergerakanDada", "Pergerakan dada", OPSI.pergerakanDada)}
            {pilihan(p, "ototBantu", "Otot bantu", OPSI.yaTidak)}
            {pilihan(p, "sianosis", "Sianosis", OPSI.yaTidak)}
          </div>
        </KartuHuruf>
        <KartuHuruf huruf="C" judul="Circulation — sirkulasi" kritis={f.nadiTeraba === "Tidak Teraba" || f.perdarahan === "Ada — Tidak Terkontrol"}>
          <div className="grid gap-3 @sm:grid-cols-2">
            {pilihan(p, "nadiTeraba", "Nadi", OPSI.nadiTeraba, true)}
            {pilihan(p, "crt", "CRT", OPSI.crt)}
          </div>
          {pilihan(p, "kualitasNadi", "Kualitas nadi", OPSI.kualitasNadi)}
          {pilihan(p, "kondisiKulit", "Kondisi kulit", OPSI.kondisiKulit)}
          {pilihan(p, "perdarahan", "Perdarahan aktif", OPSI.perdarahan)}
        </KartuHuruf>
        <KartuHuruf huruf="D" judul="Disability — neurologis" kritis={f.avpu === "Unresponsive"}>
          {pilihan(p, "avpu", "Tingkat kesadaran (AVPU)", OPSI.avpu, true)}
          <div className="grid gap-3 @sm:grid-cols-2">
            {pilihan(p, "pupil", "Pupil", OPSI.pupil)}
            {pilihan(p, "refleksCahaya", "Refleks cahaya", OPSI.refleksCahaya)}
          </div>
        </KartuHuruf>
        <KartuHuruf huruf="E" judul="Exposure — paparan" kritis={false}>
          <div className="grid gap-3 @sm:grid-cols-2">
            {pilihan(p, "traumaLuka", "Trauma / luka", OPSI.traumaLuka)}
            {pilihan(p, "suhuKulit", "Suhu kulit", OPSI.suhuKulit)}
          </div>
          {f.traumaLuka === "Ada" && medan(p, "lokasiLuka", "Lokasi luka / trauma", { placeholder: "Mis. kepala, ekstremitas kanan" })}
        </KartuHuruf>
        <div className="rounded-xl bg-slate-50/80 p-3 ring-1 ring-slate-200/70 ring-inset">
          <p className="mb-2.5 text-xs font-semibold text-slate-800">Kesan & tindakan awal</p>
          <div className="grid gap-3">
            {medan(p, "diagnosisSementara", "Kesan klinis sementara", { banyakBaris: true, placeholder: "Mis. suspek SKA, syok hipovolemik" })}
            {centang(p, "tindakanTriase", "Tindakan di area triase", OPSI.tindakanTriase)}
          </div>
        </div>
      </div>
    </section>
  );
}
