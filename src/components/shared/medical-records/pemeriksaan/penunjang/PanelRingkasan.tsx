"use client";

// Panel kanan (lengket): nilai turunan langsung dari isian, peringatan temuan kritis (SKP 2), kategori
// kesan (saran otomatis bisa ditimpa), narasi hasil (tersusun otomatis sampai diedit), waktu & simpan.

import { useId } from "react";
import { AlertTriangle, BookOpen, Check, Loader2, RefreshCw, RotateCcw, Save, Sparkles } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DateTimePicker } from "@/components/shared/inputs";
import { cn } from "@/lib/ui/utils";
import type { FormPenunjang, Kategori, Turunan } from "@/lib/pemeriksaan/penunjang";
import { KATEGORI, NADA_LABEL, NADA_TITIK, SENTUH } from "./penunjangUi";

export interface PanelRingkasanProps {
  form: FormPenunjang;
  turunan: Turunan[];
  kategori: Kategori | null;
  kategoriSaran: Kategori | null;
  onKategori: (k: Kategori | null) => void;
  keterangan: string;
  onKeterangan: (v: string) => void;
  kesan: string;
  onKesan: (v: string) => void;
  narasi: string;
  narasiManual: boolean;
  onNarasi: (v: string) => void;
  onSusunUlang: () => void;
  waktu: string;
  onWaktu: (v: string) => void;
  menyimpan: boolean;
  bisaSimpan: boolean;
  adaIsian: boolean;
  onKosongkan: () => void;
  demo: boolean;
}

export function PanelRingkasan(p: PanelRingkasanProps) {
  const id = useId();
  const kritis = p.turunan.filter((t) => t.nada === "kritis");
  const lain = p.turunan.filter((t) => t.nada !== "kritis");
  const labelSaran = KATEGORI.find((k) => k.v === p.kategoriSaran)?.label;

  return (
    <Card className="gap-3 py-3 shadow-xs">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Sparkles aria-hidden className="size-3.5 text-indigo-500" />
          Ringkasan {p.form.singkat}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-3.5 px-4">
        {kritis.length > 0 && (
          <Alert className="border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-900">
            <AlertTriangle aria-hidden className="size-4 text-rose-600" />
            <AlertTitle className="text-xs font-semibold">Temuan kritis — lapor DPJP</AlertTitle>
            <AlertDescription className="text-[11px] text-rose-800">
              <ul className="mt-1 flex flex-col gap-1">
                {kritis.map((t) => (
                  <li key={t.label}><span className="font-medium">{t.label}: {t.nilai}.</span> {t.ket}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Nilai turunan */}
        <section aria-labelledby={`${id}-t`}>
          <h3 id={`${id}-t`} className="mb-1.5 text-[11px] font-medium text-slate-600">Perhitungan otomatis</h3>
          {lain.length === 0 && kritis.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-[11px] leading-snug text-slate-500">
              {p.form.seksi.length === 0 ? "Jenis ini tanpa form baku — tulis hasil di narasi." : "Nilai turunan (mis. rasio, skor, kategori) muncul saat isian terkait terisi."}
            </p>
          ) : (
            <dl className="flex flex-col divide-y divide-slate-100 rounded-lg border border-slate-200">
              {lain.map((t) => (
                <div key={t.label} className="flex flex-col gap-0.5 px-3 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-[11px] text-slate-500">{t.label}</dt>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-slate-500">
                      <span aria-hidden className={cn("size-1.5 rounded-full", NADA_TITIK[t.nada])} />
                      {NADA_LABEL[t.nada]}
                    </span>
                  </div>
                  <dd className="text-xs font-semibold tabular-nums text-slate-800">{t.nilai}</dd>
                  {t.ket && <dd className="text-[10px] leading-snug text-slate-500">{t.ket}</dd>}
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* Kategori */}
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 flex w-full items-center justify-between text-[11px] font-medium text-slate-600">
            <span id={`${id}-k`}>Kategori kesan</span>
            {labelSaran && p.kategori !== p.kategoriSaran && (
              <Button type="button" variant="ghost" size="xs" onClick={() => p.onKategori(p.kategoriSaran)} className={cn("h-5 px-1.5 text-[10px] text-slate-700 underline-offset-2 hover:underline", SENTUH)}>
                Pakai saran: {labelSaran}
              </Button>
            )}
          </legend>
          <RadioGroup
            value={p.kategori ?? ""}
            onValueChange={(v) => p.onKategori(v as Kategori)}
            aria-labelledby={`${id}-k`}
            className="flex flex-col gap-1"
          >
            {KATEGORI.map((k) => {
              const dipilih = p.kategori === k.v;
              return (
                <RadioGroupPrimitive.Item
                  key={k.v}
                  value={k.v}
                  className={cn(
                    "group flex w-full min-w-0 items-center gap-2 rounded-md bg-white px-2 py-1.5 text-left ring-1 ring-slate-200 transition-[background-color,box-shadow] duration-150",
                    "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400",
                    dipilih && k.terpilih,
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded-full border border-slate-300 bg-white transition-colors",
                      dipilih && k.indikator,
                    )}
                  >
                    {dipilih ? <Check className="size-2.5" strokeWidth={3} /> : <span className={cn("size-1.5 rounded-full", k.titik)} />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5">
                    <span className={cn("text-[11px] font-semibold", dipilih ? "" : "text-slate-800")}>{k.label}</span>
                    <span className={cn("text-[10px]", dipilih ? "opacity-80" : "text-slate-500")}>{k.ket}</span>
                  </span>
                </RadioGroupPrimitive.Item>
              );
            })}
          </RadioGroup>
        </fieldset>

        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-ket`} className="text-[11px] font-medium text-slate-600">
            {p.form.seksi.length === 0 ? "Nama pemeriksaan" : "Keterangan"} <span className="font-normal text-slate-400">({p.form.seksi.length === 0 ? "disarankan" : "opsional"})</span>
          </Label>
          <Input
            id={`${id}-ket`}
            value={p.keterangan}
            maxLength={200}
            onChange={(e) => p.onKeterangan(e.target.value)}
            placeholder={p.form.seksi.length === 0 ? "Mis. Tes Schirmer, ABI, CTG" : `Mis. ${p.form.singkat} serial ke-2, pasca terapi`}
            className="h-8 bg-white text-xs"
            autoComplete="off"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-kesan`} className="text-[11px] font-medium text-slate-600">Kesimpulan / kesan <span className="font-normal text-slate-400">(opsional)</span></Label>
          <Input id={`${id}-kesan`} value={p.kesan} maxLength={500} onChange={(e) => p.onKesan(e.target.value)} placeholder="Mis. STEMI inferior" className="h-8 bg-white text-xs" autoComplete="off" />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <Label htmlFor={`${id}-narasi`} className="text-[11px] font-medium text-slate-600">Hasil / interpretasi</Label>
            {p.narasiManual && p.adaIsian && (
              <Button type="button" variant="ghost" size="xs" onClick={p.onSusunUlang} className={cn("h-5 px-1.5 text-[10px] text-indigo-700", SENTUH)}>
                <RefreshCw /> Susun ulang dari isian
              </Button>
            )}
          </div>
          <Textarea
            id={`${id}-narasi`}
            value={p.narasi}
            maxLength={4000}
            onChange={(e) => p.onNarasi(e.target.value)}
            aria-describedby={`${id}-narasi-b`}
            placeholder="Narasi tersusun otomatis dari isian — atau tulis sendiri."
            className="min-h-24 bg-white text-xs leading-relaxed field-sizing-content"
          />
          <p id={`${id}-narasi-b`} className="text-[10px] leading-snug text-slate-400">
            {p.narasiManual ? "Diedit manual — tidak lagi mengikuti isian." : "Mengikuti isian otomatis; ketik untuk mengedit."}
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">Waktu pemeriksaan</span>
          <DateTimePicker value={p.waktu} onChange={p.onWaktu} className="w-full text-xs" />
        </div>

        <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
          <Button type="submit" size="xs" disabled={!p.bisaSimpan || p.menyimpan} className="bg-indigo-600 text-white hover:bg-indigo-700">
            {p.menyimpan ? <Loader2 className="animate-spin" /> : <Save />}
            {p.menyimpan ? "Menyimpan…" : "Simpan hasil"}
          </Button>
          <Button type="button" variant="ghost" size="xs" onClick={p.onKosongkan} disabled={p.menyimpan || (!p.adaIsian && !p.narasi)} className="text-slate-500">
            <RotateCcw /> Kosongkan
          </Button>
          {p.demo && <span className="ml-auto text-[10px] text-amber-700">Pasien demo — tidak tersimpan ke DB</span>}
        </div>

        {p.form.acuan.length > 0 && (
          <Collapsible>
            <CollapsibleTrigger className={cn("group inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-slate-700", SENTUH)}>
              <BookOpen aria-hidden className="size-3" />
              Acuan form ({p.form.acuan.length})
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="mt-1.5 flex list-disc flex-col gap-0.5 pl-4 text-[10px] leading-snug text-slate-500">
                {p.form.acuan.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
    </Card>
  );
}
