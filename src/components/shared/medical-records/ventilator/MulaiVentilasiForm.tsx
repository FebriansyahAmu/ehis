"use client";

// Form "Mulai ventilator" — jenis (kartu radio) → jalan napas (chip, disaring per jenis) → jam mulai
// (DateTimePicker + "Sekarang") → catatan opsional. Galat validasi tampil di bawah isian sesudah submit.

import { useId, useState } from "react";
import { Play } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { cn } from "@/lib/ui/utils";
import { JALAN_NAPAS_PER_JENIS, type JalanNapas, type JenisVentilasi } from "@/lib/schemas/ventilasi/ventilasi";
import type { MulaiVentilasiInput } from "@/lib/api/ventilasi/ventilasi";
import { Chip, JALAN_NAPAS_LABEL, JENIS_INFO, SENTUH, sekarangInput } from "./ventilatorUi";

export function MulaiVentilasiForm({ busy, onSubmit }: { busy: boolean; onSubmit: (i: MulaiVentilasiInput) => void }) {
  const id = useId();
  const [jenis, setJenis] = useState<JenisVentilasi>("Invasif");
  const [jalanNapas, setJalanNapas] = useState<JalanNapas>("ETT");
  const [mulai, setMulai] = useState(sekarangInput);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);

  const gantiJenis = (j: JenisVentilasi) => {
    setJenis(j);
    setJalanNapas(JALAN_NAPAS_PER_JENIS[j][0]);
  };

  const kirim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mulai) {
      setGalat("Jam mulai wajib diisi");
      return;
    }
    setGalat(null);
    onSubmit({ jenis, jalanNapas, mulai, ...(catatan.trim() ? { catatan: catatan.trim() } : {}) });
  };

  return (
    <form onSubmit={kirim} aria-labelledby={`${id}-judul`} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <h3 id={`${id}-judul`} className="text-sm font-semibold text-slate-900">Mulai pemakaian ventilator</h3>
        <p className="mt-0.5 text-xs text-slate-500">Catat saat pasien mulai diventilasi. Jam boleh diisi mundur bila dicatat belakangan.</p>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-semibold text-slate-700">Jenis ventilasi</legend>
        <RadioGroup value={jenis} onValueChange={(v) => gantiJenis(v as JenisVentilasi)} className="grid grid-cols-1 gap-2 @lg:grid-cols-2">
          {(Object.keys(JENIS_INFO) as JenisVentilasi[]).map((j) => (
            <RadioGroupPrimitive.Item
              key={j}
              value={j}
              className={cn(
                "flex min-w-0 flex-col items-start gap-0.5 rounded-lg bg-white px-3 py-2.5 text-left ring-1 ring-slate-200 ring-inset transition-[background-color,box-shadow]",
                "hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600",
                "data-[state=checked]:bg-sky-50 data-[state=checked]:ring-2 data-[state=checked]:ring-sky-600",
              )}
            >
              <span className="text-xs font-semibold text-slate-900">{JENIS_INFO[j].label}</span>
              <span className="text-[11px] leading-snug text-slate-500">{JENIS_INFO[j].ket}</span>
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroup>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-slate-700">Jalan napas</legend>
        <RadioGroup value={jalanNapas} onValueChange={(v) => setJalanNapas(v as JalanNapas)} className="flex flex-wrap gap-1.5">
          {JALAN_NAPAS_PER_JENIS[jenis].map((j) => (
            <Chip key={j} value={j}>{JALAN_NAPAS_LABEL[j]}</Chip>
          ))}
        </RadioGroup>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-mulai`} className="text-xs font-semibold text-slate-700">Jam mulai</label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-56 flex-1">
            <DateTimePicker id={`${id}-mulai`} value={mulai} onChange={setMulai} />
          </div>
          <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setMulai(sekarangInput())}>
            Sekarang
          </Button>
        </div>
        {galat && <p role="alert" className="text-xs font-medium text-rose-700">{galat}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-catatan`} className="text-xs font-semibold text-slate-700">
          Catatan <span className="font-normal text-slate-500">(opsional — mode, setelan awal)</span>
        </label>
        <Textarea id={`${id}-catatan`} value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={1000} rows={2} className="text-sm" />
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="xs" disabled={busy} className={cn(SENTUH, "bg-sky-700 text-white hover:bg-sky-800")}>
          <Play aria-hidden="true" /> Mulai dicatat
        </Button>
      </div>
    </form>
  );
}
