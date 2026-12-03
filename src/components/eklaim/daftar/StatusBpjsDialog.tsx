"use client";

// Catat status verifikasi BPJS secara manual (EKL-FR-G1 P0 manual · C-A15). Status dari web service
// (`get_claim_status`) baru tersedia bila cons-id BPJS terpasang di E-Klaim, jadi untuk sekarang tim klaim
// menyalin hasil verifikasi dari aplikasi BPJS. Riwayat status tersimpan append-only.
// • Status = RadioGroup kartu (semua pilihan terlihat, panah berpindah); status saat ini diberi lencana
//   teks "Saat ini".
// • Catatan verifikator WAJIB untuk Pending, Tidak layak, Dispute — divalidasi saat simpan, fokus ke
//   kolom catatan dan pesannya ditautkan lewat aria-describedby.
// Komponen shadcn: Dialog · RadioGroup · Textarea · Label · Button · Spinner.

import { useId, useRef, useState } from "react";
import { Check, ClipboardPen } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { catatStatusBpjs } from "@/lib/api/eklaim/klaim";
import { STATUS_BPJS, type KlaimListItemDTO, type StatusBpjs } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { STATUS_BPJS_INFO, STATUS_BUTUH_CATATAN } from "../shared/klaimLabel";
import { BadgeNada, GalatSederhana, pesanGalat } from "../shared/klaimUi";

const TITIK: Record<string, string> = {
  slate: "bg-slate-400",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  blue: "bg-blue-500",
};

function IsiStatus({
  klaim,
  modeContoh,
  proses,
  setProses,
  onTutup,
  onBerhasil,
}: {
  klaim: KlaimListItemDTO;
  modeContoh: boolean;
  proses: boolean;
  setProses: (b: boolean) => void;
  onTutup: () => void;
  onBerhasil: (status: StatusBpjs) => void;
}) {
  const id = useId();
  const catatanRef = useRef<HTMLTextAreaElement>(null);
  const awal = klaim.statusBpjs ?? "BelumDiverifikasi";
  const [status, setStatus] = useState<StatusBpjs>(awal);
  const [catatan, setCatatan] = useState("");
  const [salahCatatan, setSalahCatatan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const butuhCatatan = STATUS_BUTUH_CATATAN.includes(status);
  const tidakBerubah = status === awal && !catatan.trim();

  const simpan = async () => {
    if (proses || tidakBerubah) return;
    if (butuhCatatan && !catatan.trim()) {
      setSalahCatatan(true);
      catatanRef.current?.focus();
      return;
    }
    setProses(true);
    setGalat(null);
    try {
      await catatStatusBpjs(klaim.id, { status, keterangan: catatan.trim() || null, expectedVersion: klaim.version });
      onBerhasil(status);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <>
      <DialogHeader className="gap-1.5">
        <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <ClipboardPen className="size-4" />
        </span>
        <DialogTitle className="text-sm">Catat status BPJS · {klaim.pasien.nama}</DialogTitle>
        <DialogDescription className="text-xs tabular-nums">
          SEP {klaim.noSep}. Status dari web service BPJS belum tersambung, jadi hasil verifikasi dicatat manual dan
          tersimpan di riwayat klaim.
        </DialogDescription>
      </DialogHeader>

      <form
        id={`${id}-form`}
        onSubmit={(e) => {
          e.preventDefault();
          void simpan();
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <p id={`${id}-status`} className="text-xs font-medium">
            Hasil verifikasi
          </p>
          <RadioGroup
            value={status}
            onValueChange={(v) => {
              setStatus(v as StatusBpjs);
              setSalahCatatan(false);
            }}
            aria-labelledby={`${id}-status`}
            disabled={proses}
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
          >
            {STATUS_BPJS.map((s) => {
              const info = STATUS_BPJS_INFO[s];
              return (
                <RadioGroupPrimitive.Item
                  key={s}
                  value={s}
                  className={cn(
                    "group/st relative flex min-h-11 min-w-0 items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-left ring-1 ring-slate-200 ring-inset transition-colors",
                    "hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
                    "disabled:cursor-not-allowed disabled:opacity-60",
                    "data-[state=checked]:bg-teal-50/60 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-600",
                  )}
                >
                  <span aria-hidden="true" className={cn("mt-1 size-1.5 shrink-0 rounded-full", TITIK[info.tone] ?? "bg-slate-400")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold">{info.label}</span>
                      {s === klaim.statusBpjs && (
                        <span className="rounded bg-white px-1 py-px text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 ring-inset">
                          Saat ini
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{info.ket}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-slate-300 ring-inset group-data-[state=checked]/st:bg-teal-600 group-data-[state=checked]/st:ring-teal-600"
                  >
                    <Check className="hidden size-2.5 text-white group-data-[state=checked]/st:block" strokeWidth={3.5} />
                  </span>
                </RadioGroupPrimitive.Item>
              );
            })}
          </RadioGroup>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-catatan`} className="text-xs">
            Catatan verifikator
            <span className="font-normal text-muted-foreground">{butuhCatatan ? " (wajib)" : " (opsional)"}</span>
          </Label>
          <Textarea
            ref={catatanRef}
            id={`${id}-catatan`}
            value={catatan}
            onChange={(e) => {
              setCatatan(e.target.value);
              if (e.target.value.trim()) setSalahCatatan(false);
            }}
            disabled={proses}
            rows={3}
            maxLength={500}
            aria-invalid={salahCatatan || undefined}
            aria-describedby={`${id}-catatan-ket`}
            placeholder={butuhCatatan ? "Salin catatan dari verifikator BPJS, mis. kekurangan berkas atau alasan penolakan" : "Catatan tambahan bila perlu"}
            className="min-h-16 text-xs md:text-xs"
          />
          <p id={`${id}-catatan-ket`} className={cn("text-[11px]", salahCatatan ? "text-rose-800" : "text-muted-foreground")}>
            {salahCatatan
              ? `Isi catatan verifikator — wajib untuk status ${STATUS_BPJS_INFO[status].label}.`
              : "Catatan tampil di riwayat status klaim dan dipakai tim klaim untuk tindak lanjut."}
          </p>
        </div>
      </form>

      {galat && <GalatSederhana judul="Status gagal dicatat" pesan={galat} />}

      {modeContoh && (
        <p className="text-[11px] text-muted-foreground">Mode data contoh: status hanya disimpan di data contoh browser ini.</p>
      )}

      <DialogFooter className="items-center">
        {status !== awal && (
          <span className="mr-auto hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
            <BadgeNada tone={STATUS_BPJS_INFO[awal].tone}>{STATUS_BPJS_INFO[awal].label}</BadgeNada>
            <span aria-hidden="true">→</span>
            <span className="sr-only">menjadi</span>
            <BadgeNada tone={STATUS_BPJS_INFO[status].tone}>{STATUS_BPJS_INFO[status].label}</BadgeNada>
          </span>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onTutup} aria-disabled={proses} className="aria-disabled:opacity-50">
          Batal
        </Button>
        <Button
          type="submit"
          form={`${id}-form`}
          size="sm"
          aria-disabled={proses || tidakBerubah}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        >
          {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : <ClipboardPen aria-hidden="true" />}
          {proses ? "Menyimpan…" : "Simpan status"}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function StatusBpjsDialog({
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  klaim: KlaimListItemDTO | null;
  modeContoh: boolean;
  onTutup: () => void;
  onBerhasil: (k: KlaimListItemDTO, status: StatusBpjs) => void;
}) {
  const [proses, setProses] = useState(false);
  return (
    <Dialog
      open={klaim !== null}
      onOpenChange={(buka) => {
        if (!buka && !proses) onTutup();
      }}
    >
      <DialogContent data-accent="teal" className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain sm:max-w-xl">
        {klaim && (
          <IsiStatus
            key={`${klaim.id}|${klaim.version}`}
            klaim={klaim}
            modeContoh={modeContoh}
            proses={proses}
            setProses={setProses}
            onTutup={() => !proses && onTutup()}
            onBerhasil={(s) => onBerhasil(klaim, s)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
