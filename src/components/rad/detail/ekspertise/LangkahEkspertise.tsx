"use client";

// Langkah 2 — Ekspertise & rilis: menulis laporan (indikasi, teknik, temuan, kesan, saran), menandai
// temuan kritis, memilih dokter penanda tangan. Terbit = tanda tangan + rilis sekaligus. Isian dipegang
// induk (tetap ada saat halaman dimuat ulang atau berpindah tab). Tombol terbit tidak dikunci: yang
// kurang ditampilkan di isiannya dan fokus pindah ke yang pertama. Ctrl/⌘+Enter = terbitkan.
// Komponen shadcn: Textarea · Badge · Button.

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { AlertTriangle, Check, FileCheck2, ListPlus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { RadAcuanDTO, RadPetugasDTO } from "@/lib/schemas/rad/radOrder";
import { PilihPetugas } from "../PilihPetugas";
import { kerangkaAda, sisipKerangka, type DrafEkspertise, type KunciSyarat, type Syarat } from "../radDetail";
import { PilihKritis } from "./PilihKritis";

/** Sasaran fokus tiap syarat terbit di langkah ini. */
export const ID_ISIAN: Record<Exclude<KunciSyarat, "identitas">, string> = {
  temuan: "rad-isi-temuan", kesan: "rad-isi-kesan", radiolog: "rad-isi-radiolog",
};

export interface StatusDraf {
  /** Ada isian yang belum disimpan. */
  berubah: boolean;
  /** Jam draf terakhir tersimpan (teks siap tampil). */
  tersimpan: string | null;
  sibuk: boolean;
  galat: string | null;
}

export function LangkahEkspertise({
  draf, onUbah, acuan, dokter, memuatDokter, atasNamaAkun, syarat, dicoba, status, ditugaskan, onSimpan, onTerbit,
}: {
  draf: DrafEkspertise;
  onUbah: (patch: Partial<DrafEkspertise>) => void;
  acuan: readonly RadAcuanDTO[];
  dokter: readonly RadPetugasDTO[];
  memuatDokter: boolean;
  /** Belum ada dokter ditugaskan & akun ini boleh melewati penugasan → tanda tangan atas nama akun. */
  atasNamaAkun: string | null;
  syarat: readonly Syarat[];
  dicoba: boolean;
  status: StatusDraf;
  ditugaskan: boolean;
  onSimpan: () => void;
  onTerbit: () => void;
}) {
  const uid = useId();
  const galat = (k: KunciSyarat) => (dicoba ? syarat.find((s) => s.k === k && !s.ok)?.galat : undefined);
  const kerangka = acuan.filter((a) => a.temuan);
  const berjudul = acuan.length > 1;

  function pintasan(e: KeyboardEvent) {
    if (e.key !== "Enter") return;
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); if (!status.sibuk) onTerbit(); }
    // Enter di isian satu baris tidak boleh memicu penerbitan.
    else if (e.target instanceof HTMLInputElement) e.preventDefault();
  }

  return (
    <Langkah
      no={2}
      nada="teal"
      terakhir
      judul="Ekspertise & rilis"
      status="aktif"
      kini={syarat.some((s) => s.k === "identitas" && s.ok)}
      ket="Temuan, kesan, dan penanda tangan wajib diisi untuk merilis laporan."
      aksi={<LencanaDraf status={status} />}
    >
      <form
        aria-labelledby="langkah-2"
        noValidate
        onSubmit={(e) => { e.preventDefault(); onTerbit(); }}
        onKeyDown={pintasan}
        className="flex flex-col"
      >
        <div className="flex flex-col gap-4 p-3.5">
          <div className="grid gap-4 @2xl:grid-cols-2">
            <Bidang id={`${uid}-indikasi`} label="Indikasi klinis">
              {(p) => <Textarea {...p} value={draf.indikasi} onChange={(e) => onUbah({ indikasi: e.target.value })} maxLength={4000} className={cn(AREA, "min-h-16")} />}
            </Bidang>
            <Bidang id={`${uid}-teknik`} label="Teknik pemeriksaan">
              {(p) => <Textarea {...p} value={draf.teknik} onChange={(e) => onUbah({ teknik: e.target.value })} maxLength={4000} className={cn(AREA, "min-h-16")} />}
            </Bidang>
          </div>

          <Bidang
            id={ID_ISIAN.temuan}
            label="Temuan"
            wajib
            galat={galat("temuan")}
            aksi={kerangka.map((a) => {
              const ada = kerangkaAda(draf.temuan, a);
              return (
                <Button
                  key={a.itemId}
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={ada}
                  className={cn(SENTUH, "max-w-full text-teal-800 hover:bg-teal-50 hover:text-teal-900")}
                  onClick={() => {
                    onUbah({ temuan: sisipKerangka(draf.temuan, a, berjudul) });
                    document.getElementById(ID_ISIAN.temuan)?.focus();
                  }}
                >
                  {ada ? <Check aria-hidden="true" /> : <ListPlus aria-hidden="true" />}
                  <span className="truncate">{ada ? "Kerangka terpasang" : "Sisipkan kerangka"}{berjudul && ` ${a.nama}`}</span>
                </Button>
              );
            })}
          >
            {(p) => <Textarea {...p} value={draf.temuan} onChange={(e) => onUbah({ temuan: e.target.value })} maxLength={8000} className={cn(AREA, "min-h-44")} />}
          </Bidang>

          <Bidang id={ID_ISIAN.kesan} label="Kesan" wajib galat={galat("kesan")}>
            {(p) => <Textarea {...p} value={draf.kesan} onChange={(e) => onUbah({ kesan: e.target.value })} maxLength={4000} className={cn(AREA, "min-h-20 font-medium")} />}
          </Bidang>

          <Bidang id={`${uid}-saran`} label="Saran">
            {(p) => <Textarea {...p} value={draf.saran} onChange={(e) => onUbah({ saran: e.target.value })} maxLength={4000} className={cn(AREA, "min-h-12")} />}
          </Bidang>

          <PilihKritis
            nilai={draf.kritis}
            lain={draf.kritisLain}
            onUbah={(kritis) => onUbah({ kritis })}
            onUbahLain={(kritisLain) => onUbah({ kritisLain })}
          />

          <div className="max-w-md">
            <p id={`${uid}-sp`} className="mb-1 text-xs font-medium text-slate-800">
              Dokter penanda tangan<span aria-hidden="true" className="text-rose-600"> *</span>
            </p>
            {atasNamaAkun && dokter.length === 0 && !memuatDokter ? (
              <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 ring-1 ring-slate-200 ring-inset">
                Belum ada dokter yang ditugaskan ke Radiologi. Laporan ditandatangani atas nama akun ini: <span className="font-medium text-slate-900">{atasNamaAkun}</span>.
              </p>
            ) : (
              <PilihPetugas
                id={ID_ISIAN.radiolog}
                petugas={dokter}
                nilai={draf.radiologId ? [draf.radiologId] : []}
                onUbah={([radiologId]) => onUbah({ radiologId: radiologId ?? "" })}
                memuat={memuatDokter}
                placeholder="Pilih dokter"
                labelledBy={`${uid}-sp`}
                describedBy={galat("radiolog") ? `${uid}-gsp` : undefined}
                salah={!!galat("radiolog")}
              />
            )}
            {galat("radiolog") && <Galat id={`${uid}-gsp`}>{galat("radiolog")}</Galat>}
          </div>

          {status.galat && (
            <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
              <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{status.galat}
            </p>
          )}
        </div>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-slate-200 bg-white px-3.5 py-2.5">
          <p className="mr-auto hidden text-[11px] text-muted-foreground @2xl:block">
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-sans text-[10px]">Ctrl</kbd> + <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-sans text-[10px]">Enter</kbd> untuk merilis
          </p>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" size="xs" className={cn(SENTUH, "bg-white")} disabled={status.sibuk || !ditugaskan || !status.berubah} onClick={onSimpan}>
              {status.sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}Simpan draf
            </Button>
            <Button type="submit" size="xs" className={SENTUH} disabled={status.sibuk || !ditugaskan}>
              <FileCheck2 aria-hidden="true" />Tanda tangani &amp; rilis
            </Button>
          </div>
        </div>
      </form>
    </Langkah>
  );
}

// ── Potongan ────────────────────────────────────────────────────────────────

const AREA = "max-h-[60dvh] resize-none overflow-y-auto bg-white px-2.5 py-2 text-[13px] leading-relaxed md:text-[13px]";

function LencanaDraf({ status }: { status: StatusDraf }) {
  const teks = status.berubah ? "Belum disimpan" : status.tersimpan ? `Draf tersimpan ${status.tersimpan}` : null;
  return (
    <span role="status">
      {teks && (
        <Badge className={cn(
          "h-5 rounded-full px-2 text-[10px] font-semibold ring-1 ring-inset",
          status.berubah ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-slate-50 text-slate-700 ring-slate-200",
        )}>{teks}</Badge>
      )}
    </span>
  );
}

function Galat({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-700">
      <AlertTriangle aria-hidden="true" className="size-3 shrink-0" />{children}
    </p>
  );
}

interface PropsIsian { id: string; "aria-invalid"?: true; "aria-describedby"?: string; required?: boolean }

function Bidang({ id, label, wajib, galat, aksi, children }: {
  id: string; label: string; wajib?: boolean; galat?: string; aksi?: ReactNode; children: (p: PropsIsian) => ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1 flex min-h-6 flex-wrap items-center gap-x-2">
        <label htmlFor={id} className="mr-auto text-xs font-medium text-slate-800">
          {label}{wajib && <span aria-hidden="true" className="text-rose-600"> *</span>}
        </label>
        {aksi}
      </div>
      {children({ id, required: wajib, "aria-invalid": galat ? true : undefined, "aria-describedby": galat ? `${id}-g` : undefined })}
      {galat && <Galat id={`${id}-g`}>{galat}</Galat>}
    </div>
  );
}
