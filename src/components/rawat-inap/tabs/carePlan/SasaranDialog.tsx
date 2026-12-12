"use client";

// Dialog tambah / ubah SASARAN (goal) per PPA — dirumuskan SMART (STARKES PAP 1.1): apa yang
// ingin dicapai, ukurannya, batas waktunya, dan intervensi untuk mencapainya. Capaian & evaluasi
// diisi saat reviu. Validasi saat simpan: galat + fokus ke isian.

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { SENTUH, Segmen } from "../../riUi";
import { Isian } from "./carePlanUi";
import IntervensiEditor from "./IntervensiEditor";
import {
  BATAS_CEPAT, GOAL_STATUS_CFG, GOAL_STATUS_OPTS, PPA_DEFS,
  formatIntervensi, parseIntervensi,
  type CarePlanGoalDTO, type GoalInput, type GoalStatusDTO, type Intervensi, type PpaDTO,
} from "./carePlanShared";

interface Props {
  open: boolean;
  onOpenChange: (buka: boolean) => void;
  /** Rumusan masalah induk (konteks di kepala dialog). */
  masalah: string;
  awal?: CarePlanGoalDTO;
  ppaBawaan: PpaDTO;
  onSimpan: (input: GoalInput) => Promise<boolean>;
}

export default function SasaranDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <IsiDialog key={props.awal?.id ?? "baru"} {...props} />}
    </Dialog>
  );
}

function IsiDialog({ onOpenChange, masalah, awal, ppaBawaan, onSimpan }: Props) {
  const ubah = !!awal;
  const [ppa, setPpa] = useState<PpaDTO>(awal?.ppa ?? ppaBawaan);
  const [target, setTarget] = useState(awal?.target ?? "");
  const [indikator, setIndikator] = useState(awal?.indikator ?? "");
  const [batas, setBatas] = useState(awal?.targetWaktu ?? "3×24 jam");
  const [intervensi, setIntervensi] = useState<Intervensi[]>((awal?.intervensi ?? []).map(parseIntervensi));
  const [status, setStatus] = useState<GoalStatusDTO>(awal?.status ?? "Belum_Tercapai");
  const [evaluasi, setEvaluasi] = useState(awal?.evaluasi ?? "");
  const [galat, setGalat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const targetRef = useRef<HTMLTextAreaElement>(null);
  const dirty = target.trim() !== (awal?.target ?? "") || evaluasi.trim() !== (awal?.evaluasi ?? "");

  async function simpan() {
    if (busy) return;
    if (!target.trim()) {
      setGalat("Sasaran wajib diisi.");
      targetRef.current?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSimpan({
      ppa,
      target: target.trim(),
      indikator: indikator.trim(),
      targetWaktu: batas.trim(),
      intervensi: intervensi.map(formatIntervensi).filter(Boolean),
      status,
      evaluasi: evaluasi.trim(),
    });
    setBusy(false);
    if (ok) onOpenChange(false);
  }

  return (
    <DialogContent
      data-accent="emerald"
      className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-xl"
      showCloseButton={!busy}
      onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}
      onInteractOutside={(e) => { if (busy || dirty) e.preventDefault(); }}
    >
      <DialogHeader className="border-b border-slate-100 px-5 py-4">
        <DialogTitle className="text-base">{ubah ? "Ubah sasaran" : "Tambah sasaran"}</DialogTitle>
        <DialogDescription className="line-clamp-2 text-xs">Masalah: {masalah}</DialogDescription>
      </DialogHeader>

      <div className="grid content-start gap-4 overflow-y-auto overscroll-contain px-5 py-4">
        <Isian label="Penanggung jawab (PPA)">
          <Segmen<PpaDTO>
            label="Penanggung jawab"
            value={ppa}
            onChange={setPpa}
            opsi={PPA_DEFS.map((p) => ({ value: p.value, label: p.label, dot: p.dot }))}
          />
        </Isian>

        <Isian
          id="rat-target"
          label="Sasaran"
          wajib
          galat={galat}
          bantuan="Hasil yang diharapkan, dapat diamati dan diukur."
        >
          <Textarea
            id="rat-target"
            ref={targetRef}
            rows={2}
            value={target}
            onChange={(e) => { setTarget(e.target.value); if (galat) setGalat(null); }}
            aria-invalid={galat ? true : undefined}
            aria-describedby={galat ? "rat-target-galat" : undefined}
            placeholder="mis. Sesak berkurang, SpO₂ ≥ 95% tanpa oksigen"
            className="min-h-14 text-sm"
          />
        </Isian>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Isian id="rat-indikator" label="Indikator / parameter">
            <Input
              id="rat-indikator"
              value={indikator}
              onChange={(e) => setIndikator(e.target.value)}
              placeholder="mis. RR, SpO₂, skor nyeri NRS"
              className="h-8 text-sm"
            />
          </Isian>
          <Isian id="rat-batas" label="Batas waktu" bantuan="Dihitung sejak sasaran dicatat.">
            <Input
              id="rat-batas"
              value={batas}
              onChange={(e) => setBatas(e.target.value)}
              placeholder="3×24 jam"
              className="h-8 w-36 text-sm tabular-nums"
            />
          </Isian>
        </div>
        <div role="group" aria-label="Pilihan cepat batas waktu" className="-mt-2 flex flex-wrap gap-1">
          {BATAS_CEPAT.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={batas === b}
              onClick={() => setBatas(b)}
              className={cn(
                SENTUH,
                "h-6 rounded-md border px-2 text-[11px] tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
                batas === b ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-slate-200 text-slate-600 hover:bg-slate-50",
              )}
            >
              {b}
            </button>
          ))}
        </div>

        <Isian label="Intervensi" bantuan="Tindakan untuk mencapai sasaran; order obat/penunjang tetap lewat tab masing-masing.">
          <IntervensiEditor value={intervensi} onChange={setIntervensi} />
        </Isian>

        {(ubah || status !== "Belum_Tercapai") && (
          <div className="grid gap-4 rounded-lg bg-slate-50 p-3">
            <Isian label="Capaian">
              <Segmen<GoalStatusDTO>
                label="Capaian"
                value={status}
                onChange={setStatus}
                opsi={GOAL_STATUS_OPTS.map((s) => ({ value: s, label: GOAL_STATUS_CFG[s].label, dot: GOAL_STATUS_CFG[s].dot }))}
              />
            </Isian>
            <Isian id="rat-evaluasi" label="Evaluasi">
              <Textarea
                id="rat-evaluasi"
                rows={2}
                value={evaluasi}
                onChange={(e) => setEvaluasi(e.target.value)}
                placeholder="Hasil reviu: yang sudah/belum tercapai, hambatan, revisi rencana…"
                className="min-h-14 bg-white text-sm"
              />
            </Isian>
          </div>
        )}
      </div>

      <DialogFooter className="border-t border-slate-100 px-5 py-3">
        <Button size="xs" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Batal</Button>
        <Button size="xs" disabled={busy} onClick={simpan}>
          {busy && <Loader2 className="animate-spin" />}
          {ubah ? "Simpan perubahan" : "Tambah sasaran"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
