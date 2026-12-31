"use client";

// Kartu ventilasi yang sedang berjalan: durasi hidup (diperbarui tiap menit), bilah menuju ambang 96 jam
// (invasif — batas 96.71/96.72), lalu isian "Catat selesai" (jam + cara selesai + catatan).

import { useId, useState } from "react";
import { Square, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { cn } from "@/lib/ui/utils";
import { CARA_SELESAI, type CaraSelesai } from "@/lib/schemas/ventilasi/ventilasi";
import type { SelesaiVentilasiInput, VentilasiDTO } from "@/lib/api/ventilasi/ventilasi";
import { BilahAmbang, CARA_SELESAI_LABEL, Chip, JALAN_NAPAS_LABEL, JENIS_INFO, SENTUH, fmtDurasi, fmtWaktu, menitEpisode, sekarangInput } from "./ventilatorUi";

export function BerjalanKartu({ v, kini, busy, canAct, onSelesai }: {
  v: VentilasiDTO;
  kini: Date;
  busy: boolean;
  canAct: boolean;
  onSelesai: (i: SelesaiVentilasiInput) => void;
}) {
  const id = useId();
  const [selesai, setSelesai] = useState(sekarangInput);
  const [cara, setCara] = useState<CaraSelesai | "">("");
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const menit = menitEpisode(v, kini);
  const jam = Math.floor(menit / 60);
  const invasif = v.jenis === "Invasif";

  const kirim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selesai || !cara) {
      setGalat(!selesai ? "Jam selesai wajib diisi" : "Pilih cara selesai");
      return;
    }
    setGalat(null);
    onSelesai({ selesai, caraSelesai: cara, ...(catatan.trim() ? { catatan: catatan.trim() } : {}) });
  };

  return (
    <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-4 rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start gap-3">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
          <Wind className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-800">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-sky-600 motion-safe:animate-pulse" />
            Sedang berjalan
          </p>
          <h3 id={`${id}-judul`} className="text-[15px] font-semibold text-slate-900">{JENIS_INFO[v.jenis].label}</h3>
          <p className="text-xs text-slate-600">
            {JALAN_NAPAS_LABEL[v.jalanNapas]} · mulai {fmtWaktu(v.mulaiAt)}{v.dariIgd && " di IGD"} · oleh {v.mulaiOleh}
          </p>
        </div>
        <p className="text-right">
          <span className="block text-[11px] text-slate-500">Durasi</span>
          <span className="text-lg font-semibold tabular-nums text-slate-900">{fmtDurasi(menit)}</span>
        </p>
      </div>

      {invasif ? (
        <div className="flex flex-col gap-1.5">
          <BilahAmbang jam={jam} label={`Jam ventilasi invasif menuju ambang 96 jam: ${jam} jam`} />
          <p className="text-[11px] text-slate-600">
            {jam >= 96
              ? "Sudah ≥ 96 jam berturut-turut — kode prosedur 96.72."
              : `${96 - jam} jam lagi menuju 96 jam — saat ini kode prosedur 96.71.`}
          </p>
        </div>
      ) : (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">Non-invasif — tidak dihitung jam ventilator klaim.</p>
      )}

      {v.catatan && <p className="whitespace-pre-line rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{v.catatan}</p>}

      {canAct && (
        <form onSubmit={kirim} aria-label="Catat selesai pemakaian ventilator" className="flex flex-col gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-selesai`} className="text-xs font-semibold text-slate-700">Jam selesai</label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-56 flex-1">
                <DateTimePicker id={`${id}-selesai`} value={selesai} onChange={setSelesai} />
              </div>
              <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setSelesai(sekarangInput())}>
                Sekarang
              </Button>
            </div>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-slate-700">Cara selesai</legend>
            <RadioGroup value={cara} onValueChange={(x) => setCara(x as CaraSelesai)} className="flex flex-wrap gap-1.5">
              {CARA_SELESAI.map((c) => (
                <Chip key={c} value={c}>{CARA_SELESAI_LABEL[c]}</Chip>
              ))}
            </RadioGroup>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-catatan`} className="text-xs font-semibold text-slate-700">
              Catatan <span className="font-normal text-slate-500">(opsional)</span>
            </label>
            <Textarea id={`${id}-catatan`} value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={1000} rows={2} className="text-sm" />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {galat && <p role="alert" className="mr-auto text-xs font-medium text-rose-700">{galat}</p>}
            <Button type="submit" size="xs" disabled={busy} className={cn(SENTUH, "bg-sky-700 text-white hover:bg-sky-800")}>
              <Square aria-hidden="true" /> Catat selesai
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
