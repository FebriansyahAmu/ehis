"use client";

// Bagian Keputusan triase: kartu level P1–P4 (kartu pilihan = shadcn RadioGroup; terpilih ditandai
// cincin + ikon centang, tanpa mengubah ukuran kartu) · saran level dari primary survey (bantuan,
// perawat tetap memutuskan) · penanggung jawab (perawat yang ditugaskan di ruangan kunjungan, bawaan
// akun login) · waktu triase (bawaan sekarang, jam dinding RS).
// Komponen shadcn: RadioGroup · Select · Input · Button.

import { CircleCheck, ClipboardList, Lightbulb, RotateCcw } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { toLocalInputValue } from "@/lib/time/localTime";
import { TRIASE_CFG, type TriaseKode } from "../igdLanding";
import { KepalaBagian, type SeksiProps } from "./SeksiTriase";
import { Legenda } from "./PilihanTriase";
import { alasanSaran, idIsian, saranLevel } from "./triaseForm";

const LEVEL: TriaseKode[] = ["P1", "P2", "P3", "P4"];

const PILIH: Record<TriaseKode, string> = {
  P1: "data-[state=checked]:bg-rose-50 data-[state=checked]:ring-2 data-[state=checked]:ring-rose-500",
  P2: "data-[state=checked]:bg-amber-50 data-[state=checked]:ring-2 data-[state=checked]:ring-amber-500",
  P3: "data-[state=checked]:bg-emerald-50 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-600",
  P4: "data-[state=checked]:bg-slate-100 data-[state=checked]:ring-2 data-[state=checked]:ring-slate-700",
};

export function KeputusanTriase({
  perawatOpsi, lengkap, terberat, ...p
}: SeksiProps & {
  perawatOpsi: string[];
  lengkap: boolean;
  /** Level kriteria tabel triase terberat yang dicentang (bantuan, bukan pemetaan otomatis ke P1–P4). */
  terberat?: { label: string; responsTime: string } | null;
}) {
  const { f, set, galat, disabled } = p;
  const saran = saranLevel(f);
  const alasan = alasanSaran(f);
  const beda = saran && f.triageLevel && f.triageLevel !== saran;
  const idLevel = idIsian("triageLevel");

  return (
    <section id="bagian-keputusan" aria-labelledby="bagian-keputusan-judul" className="scroll-mt-3">
      <KepalaBagian id="keputusan" no={5} judul="Keputusan triase" ket="Level prioritas dan penanggung jawab" lengkap={lengkap} />

      {saran && (
        <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg bg-sky-50 px-3 py-2 text-[11px] text-sky-900" role="note">
          <Lightbulb aria-hidden="true" className="size-3.5 shrink-0 text-sky-700" />
          <span>
            Saran dari primary survey: <b className="font-semibold">{saran} · {TRIASE_CFG[saran].warna}</b>
            {alasan.length > 0 && <span className="text-sky-800"> — {alasan.join(", ")}</span>}
          </span>
          {f.triageLevel !== saran && !disabled && (
            <Button type="button" variant="outline" size="xs" onClick={() => set("triageLevel", saran)} className="ml-auto bg-white">
              Pakai saran
            </Button>
          )}
        </div>
      )}

      {terberat && (
        <p className="mb-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700" role="note">
          <ClipboardList aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
          <span>
            Kriteria terberat yang dicentang: <b className="font-semibold text-slate-900">{terberat.label}</b>
            {terberat.responsTime && <> · waktu respons {terberat.responsTime}</>}
          </span>
        </p>
      )}

      <fieldset className="min-w-0">
        <Legenda id={`${idLevel}-leg`} wajib>Level triase</Legenda>
        <RadioGroup
          id={idLevel}
          value={f.triageLevel}
          onValueChange={(v) => set("triageLevel", v as TriaseKode)}
          disabled={disabled}
          aria-labelledby={`${idLevel}-leg`}
          aria-required
          aria-invalid={galat.triageLevel ? true : undefined}
          aria-describedby={galat.triageLevel ? `${idLevel}-galat` : beda ? `${idLevel}-beda` : undefined}
          className="grid grid-cols-2 gap-2 @2xl:grid-cols-4"
        >
          {LEVEL.map((l) => {
            const c = TRIASE_CFG[l];
            return (
              <RadioGroupPrimitive.Item
                key={l}
                value={l}
                className={cn(
                  "group/lvl relative flex flex-col items-start gap-1 rounded-xl bg-white p-3 text-left shadow-xs ring-1 ring-slate-200 ring-inset transition-colors outline-none",
                  "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                  PILIH[l],
                  galat.triageLevel && "ring-rose-300",
                )}
              >
                <span className="flex w-full items-center gap-1.5">
                  <span aria-hidden="true" className={cn("size-2.5 rounded-full", c.dot)} />
                  <span className="text-sm font-semibold text-slate-900">{l}</span>
                  <span className="text-[11px] text-slate-500">{c.warna}</span>
                  <CircleCheck aria-hidden="true" className="ml-auto hidden size-4 text-slate-800 group-data-[state=checked]/lvl:block" />
                </span>
                <span className="text-[11px]/snug text-slate-600">{c.arti}</span>
                {saran === l && (
                  <span className="mt-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-800">Sesuai saran</span>
                )}
              </RadioGroupPrimitive.Item>
            );
          })}
        </RadioGroup>
        {galat.triageLevel && <p id={`${idLevel}-galat`} className="mt-1 text-[11px] font-medium text-rose-700">{galat.triageLevel}</p>}
        {beda && !galat.triageLevel && (
          <p id={`${idLevel}-beda`} className="mt-1.5 text-[11px] text-amber-800">
            Level berbeda dari saran ({saran}). Pastikan alasan klinis tercatat di kesan klinis.
          </p>
        )}
      </fieldset>

      <div className="mt-3 grid gap-3 @2xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={idIsian("perawatTriase")} className="text-[11px] font-medium text-slate-600">
            Perawat triase<span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
          </label>
          <Select value={f.perawatTriase} onValueChange={(v) => set("perawatTriase", v)} disabled={disabled}>
            <SelectTrigger
              id={idIsian("perawatTriase")}
              size="sm"
              aria-invalid={galat.perawatTriase ? true : undefined}
              aria-describedby={galat.perawatTriase ? `${idIsian("perawatTriase")}-galat` : undefined}
              className="h-8 w-full bg-white text-xs"
            >
              <SelectValue placeholder="Pilih perawat" />
            </SelectTrigger>
            <SelectContent data-accent="sky" className="z-[60]">
              {perawatOpsi.map((n) => <SelectItem key={n} value={n} className="text-xs">{n}</SelectItem>)}
            </SelectContent>
          </Select>
          {galat.perawatTriase
            ? <p id={`${idIsian("perawatTriase")}-galat`} className="text-[11px] font-medium text-rose-700">{galat.perawatTriase}</p>
            : <p className="text-[10px] text-slate-500">Perawat yang ditugaskan di ruangan kunjungan</p>}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={idIsian("waktuTriase")} className="text-[11px] font-medium text-slate-600">Waktu triase</label>
          <div className="flex items-center gap-1.5">
            <Input
              id={idIsian("waktuTriase")}
              type="datetime-local"
              value={f.waktuTriase}
              onChange={(e) => set("waktuTriase", e.target.value)}
              max={toLocalInputValue(new Date().toISOString())}
              disabled={disabled}
              aria-invalid={galat.waktuTriase ? true : undefined}
              aria-describedby={galat.waktuTriase ? `${idIsian("waktuTriase")}-galat` : undefined}
              className="h-8 bg-white tabular-nums md:text-xs"
            />
            <Button type="button" variant="ghost" size="xs" disabled={disabled} onClick={() => set("waktuTriase", toLocalInputValue(new Date().toISOString()))}>
              <RotateCcw aria-hidden="true" /> Sekarang
            </Button>
          </div>
          {galat.waktuTriase
            ? <p id={`${idIsian("waktuTriase")}-galat`} className="text-[11px] font-medium text-rose-700">{galat.waktuTriase}</p>
            : <p className="text-[10px] text-slate-500">Jam dinding rumah sakit</p>}
        </div>
      </div>
    </section>
  );
}
