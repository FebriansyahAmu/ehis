"use client";

// Form instruksi diet (≈ FHIR NutritionOrder intent=order). Isian dipetakan 1:1 ke elemen
// SATUSEHAT: jenis diet → oralDiet.type · bentuk → oralDiet.texture.modifier · target zat gizi →
// oralDiet.nutrient · frekuensi → oralDiet.schedule · formula → enteralFormula · pantangan →
// excludeFoodModifier · instruksi → oralDiet.instruction. Validasi = schema Zod yang sama dgn server.

import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Utensils, Moon, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { DateTimePicker } from "@/components/shared/inputs";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import {
  BENTUK_MAKANAN, JALUR_ENTERAL, JALUR_ENTERAL_LABEL, JENIS_DIET, KELOMPOK_DIET, RUTE_LABEL, RUTE_OPSI, ZAT_GIZI, saranKebutuhan,
  type BentukKey, type JalurEnteral, type Rute, type ZatKey,
} from "@/lib/gizi/katalogGizi";
import { InstruksiDietInput, type InstruksiDietDTO } from "@/lib/schemas/gizi/giziNutrisi";
import { ChipPilih, Segmen, fmtAngka } from "./giziUi";
import { DialogIsian, Isian, RingkasanGalat, ariaGalat } from "./DialogIsian";

interface FormDiet {
  waktuMulai: string;
  puasa: boolean;
  alasanPuasa: string;
  jenisDiet: string[];
  jenisDietLain: string;
  rute: Rute;
  bentuk: BentukKey | null;
  jalur: JalurEnteral;
  formula: string;
  volumeMl: string;
  frekuensiEnteral: string;
  kecepatan: string;
  densitas: string;
  frekuensiUtama: number;
  frekuensiSelingan: number;
  target: Record<ZatKey, string>;
  pantangan: string;
  instruksi: string;
}

const targetKosong = () => Object.fromEntries(ZAT_GIZI.map((g) => [g.key, ""])) as Record<ZatKey, string>;
const teks = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

function dariInstruksi(i: InstruksiDietDTO | null): FormDiet {
  const t = targetKosong();
  if (i) for (const g of ZAT_GIZI) t[g.key] = teks(i.target[g.key]);
  return {
    waktuMulai: toLocalInputValue(new Date().toISOString()),
    puasa: false, alasanPuasa: "",
    jenisDiet: i && !i.puasa ? i.jenisDiet : [],
    jenisDietLain: i?.jenisDietLain ?? "",
    rute: i && !i.puasa ? i.rute : "oral",
    bentuk: i?.bentuk ?? null,
    jalur: i?.enteral?.jalur ?? "ngt",
    formula: i?.enteral?.formula ?? "",
    volumeMl: teks(i?.enteral?.volumeMl), frekuensiEnteral: teks(i?.enteral?.frekuensi),
    kecepatan: teks(i?.enteral?.kecepatanMlJam), densitas: teks(i?.enteral?.densitas),
    frekuensiUtama: i && !i.puasa ? i.frekuensiUtama : 3,
    frekuensiSelingan: i && !i.puasa ? i.frekuensiSelingan : 2,
    target: t,
    pantangan: i?.pantangan ?? "", instruksi: i?.instruksi ?? "",
  };
}

/** "1.700" / "1700,5" → angka; kosong → undefined; tak valid → NaN (ditolak Zod "harus angka"). */
function angka(s: string): number | undefined {
  const t = s.trim().replace(/\./g, "").replace(",", ".");
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

function keInput(f: FormDiet): InstruksiDietInput {
  const enteral = f.rute === "oral" ? undefined : {
    jalur: f.jalur, formula: f.formula.trim(),
    volumeMl: angka(f.volumeMl) ?? Number.NaN, frekuensi: angka(f.frekuensiEnteral) ?? Number.NaN,
    kecepatanMlJam: angka(f.kecepatan), densitas: angka(f.densitas),
  };
  return {
    waktuMulai: localInputToIso(f.waktuMulai),
    puasa: f.puasa, alasanPuasa: f.alasanPuasa || undefined,
    jenisDiet: f.jenisDiet, jenisDietLain: f.jenisDietLain || undefined,
    rute: f.rute, bentuk: f.bentuk ?? undefined,
    enteral: f.puasa ? undefined : enteral,
    frekuensiUtama: f.frekuensiUtama, frekuensiSelingan: f.frekuensiSelingan,
    target: Object.fromEntries(ZAT_GIZI.map((g) => [g.key, angka(f.target[g.key])])) as InstruksiDietInput["target"],
    pantangan: f.pantangan || undefined, instruksi: f.instruksi || undefined,
  };
}

const ID_GALAT: Record<string, string> = {
  alasanPuasa: "diet-alasan-puasa", bentuk: "diet-bentuk", enteral: "diet-enteral-formula", jenisDiet: "diet-jenis",
};
function idGalat(path: (string | number | symbol)[]): string {
  const [a, b] = path.map(String);
  if (a === "enteral" && b) return `diet-enteral-${b}`;
  if (a === "target" && b) return `diet-target-${b}`;
  return ID_GALAT[a] ?? `diet-${a}`;
}

function Stepper({ id, label, nilai, onUbah, maks = 6 }: { id: string; label: string; nilai: number; onUbah: (n: number) => void; maks?: number }) {
  return (
    <div className="grid gap-1">
      <span id={`${id}-label`} className="text-xs font-medium text-slate-700">{label}</span>
      <div role="group" aria-labelledby={`${id}-label`} className="inline-flex w-fit items-center rounded-md border border-slate-200 bg-white">
        <Button type="button" size="icon-xs" variant="ghost" aria-label={`Kurangi ${label}`} disabled={nilai <= 0} onClick={() => onUbah(nilai - 1)}><Minus /></Button>
        <output id={id} aria-live="polite" className="w-8 text-center text-xs font-semibold tabular-nums">{nilai}×</output>
        <Button type="button" size="icon-xs" variant="ghost" aria-label={`Tambah ${label}`} disabled={nilai >= maks} onClick={() => onUbah(nilai + 1)}><Plus /></Button>
      </div>
    </div>
  );
}

export function FormInstruksiDiet({
  open, onOpenChange, aktif, bbKg, onSimpan,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Instruksi yang berlaku — dipakai sebagai titik awal (mengubah diet = instruksi baru). */
  aktif: InstruksiDietDTO | null;
  bbKg: number | null;
  onSimpan: (input: InstruksiDietInput) => Promise<boolean>;
}) {
  const [form, setForm] = useState<FormDiet>(() => dariInstruksi(aktif));
  const [awal, setAwal] = useState<FormDiet>(form);
  const [tampilGalat, setTampilGalat] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    if (!open) return;
    const f = dariInstruksi(aktif);
    setForm(f); setAwal(f); setTampilGalat(false);
  }, [open, aktif]);

  const set = <K extends keyof FormDiet>(k: K, v: FormDiet[K]) => setForm((p) => ({ ...p, [k]: v }));
  const berubah = JSON.stringify({ ...form, waktuMulai: "" }) !== JSON.stringify({ ...awal, waktuMulai: "" });

  const hasil = useMemo(() => InstruksiDietInput.safeParse(keInput(form)), [form]);
  const galatList = useMemo(() => {
    if (!tampilGalat || hasil.success) return [];
    const seen = new Set<string>();
    return hasil.error.issues.flatMap((i) => {
      const kunci = idGalat(i.path);
      if (seen.has(kunci)) return [];
      seen.add(kunci);
      return [{ kunci, pesan: i.message }];
    });
  }, [tampilGalat, hasil]);
  const g = (kunci: string) => galatList.find((x) => x.kunci === kunci)?.pesan;
  const lompat = (kunci: string) => document.getElementById(kunci)?.focus();

  const saran = saranKebutuhan(bbKg);
  const vol = angka(form.volumeMl), frek = angka(form.frekuensiEnteral), dens = angka(form.densitas);
  const energiEnteral = vol && frek && dens && Number.isFinite(vol * frek * dens) ? Math.round(vol * frek * dens) : null;

  async function simpan() {
    setTampilGalat(true);
    if (!hasil.success) {
      const first = hasil.error.issues[0];
      if (first) requestAnimationFrame(() => lompat(idGalat(first.path)));
      return;
    }
    setSibuk(true);
    const ok = await onSimpan(keInput(form));
    setSibuk(false);
    if (ok) onOpenChange(false);
  }

  function toggleDiet(key: string) {
    set("jenisDiet", form.jenisDiet.includes(key) ? form.jenisDiet.filter((k) => k !== key) : form.jenisDiet.length >= 4 ? form.jenisDiet : [...form.jenisDiet, key]);
  }

  return (
    <DialogIsian
      open={open} onOpenChange={onOpenChange}
      judul={aktif ? "Ubah instruksi diet" : "Instruksi diet baru"}
      ket={aktif ? "Instruksi baru akan menggantikan instruksi yang berlaku saat ini. Riwayat tetap tersimpan." : "Order diet pasien selama dirawat. Kode diet mengikuti terminologi SATUSEHAT."}
      berubah={berubah} sibuk={sibuk} labelSimpan="Simpan instruksi" onSimpan={simpan}
      galat={<RingkasanGalat galat={galatList} onLompat={lompat} />}
    >
      <div className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">Berlaku mulai</span>
            <DateTimePicker value={form.waktuMulai} onChange={(v) => set("waktuMulai", v)} />
          </div>
          <label className="flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700">
            <Switch checked={form.puasa} onCheckedChange={(v) => set("puasa", v)} aria-describedby="diet-puasa-ket" />
            <Moon className="size-3.5 text-slate-500" aria-hidden="true" /> Puasa (NPO)
          </label>
        </div>

        {form.puasa ? (
          <Isian id="diet-alasan-puasa" label="Alasan puasa" wajib galat={g("diet-alasan-puasa")} hint="Mis. persiapan operasi, pemeriksaan endoskopi, penurunan kesadaran.">
            <Textarea id="diet-alasan-puasa" rows={2} value={form.alasanPuasa} onChange={(e) => set("alasanPuasa", e.target.value)} {...ariaGalat("diet-alasan-puasa", g("diet-alasan-puasa"))} />
          </Isian>
        ) : (
          <>
            <fieldset className="grid gap-2" id="diet-jenis" tabIndex={-1}>
              <legend className="mb-1 text-xs font-medium text-slate-700">
                Jenis diet <span className="font-normal text-slate-500">— kosongkan bila makanan biasa tanpa diet khusus (maks. 4)</span>
              </legend>
              {KELOMPOK_DIET.map((kel) => (
                <div key={kel} className="grid gap-1 sm:grid-cols-[9rem_1fr] sm:items-start">
                  <span className="pt-1 text-[11px] text-slate-500">{kel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {JENIS_DIET.filter((d) => d.kelompok === kel).map((d) => (
                      <ChipPilih key={d.key} aktif={form.jenisDiet.includes(d.key)} onClick={() => toggleDiet(d.key)}
                        disabled={!form.jenisDiet.includes(d.key) && form.jenisDiet.length >= 4}>
                        {d.label}
                      </ChipPilih>
                    ))}
                  </div>
                </div>
              ))}
              <Isian id="diet-jenisDietLain" label="Diet lainnya" className="mt-1 sm:max-w-md">
                <Input id="diet-jenisDietLain" className="h-8 text-xs" placeholder="Mis. Diet rendah kalium" value={form.jenisDietLain} onChange={(e) => set("jenisDietLain", e.target.value)} />
              </Isian>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1">
                <span className="text-xs font-medium text-slate-700">Rute pemberian</span>
                <Segmen label="Rute pemberian" value={form.rute} onChange={(v) => set("rute", v)}
                  opsi={RUTE_OPSI.map((r) => ({ value: r, label: RUTE_LABEL[r] }))} />
              </div>
              {form.rute !== "enteral" && (
                <div className="grid gap-1">
                  <span className="text-xs font-medium text-slate-700">Bentuk makanan<span className="text-red-600" aria-hidden="true"> *</span></span>
                  <Segmen label="Bentuk makanan" idPertama="diet-bentuk" value={form.bentuk} onChange={(v) => set("bentuk", v)}
                    opsi={BENTUK_MAKANAN.map((b) => ({ value: b.key, label: b.label }))} />
                  {g("diet-bentuk") ? <p className="text-[11px] text-red-700"><span className="sr-only">Galat: </span>{g("diet-bentuk")}</p>
                    : form.bentuk && <p className="text-[11px] text-slate-500">{BENTUK_MAKANAN.find((b) => b.key === form.bentuk)?.ket}</p>}
                </div>
              )}
            </div>

            {form.rute !== "oral" && (
              <fieldset className="grid gap-3 rounded-lg border border-sky-200 bg-sky-50/40 p-3">
                <legend className="px-1 text-xs font-semibold text-sky-900">Formula enteral</legend>
                <div className="grid gap-1">
                  <span className="text-xs font-medium text-slate-700">Jalur</span>
                  <Segmen label="Jalur enteral" value={form.jalur} onChange={(v) => set("jalur", v)}
                    opsi={JALUR_ENTERAL.map((j) => ({ value: j, label: JALUR_ENTERAL_LABEL[j] }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Isian id="diet-enteral-formula" label="Nama formula" wajib galat={g("diet-enteral-formula")} className="sm:col-span-2">
                    <Input id="diet-enteral-formula" className="h-8 text-xs" placeholder="Mis. formula standar polimerik" value={form.formula} onChange={(e) => set("formula", e.target.value)} {...ariaGalat("diet-enteral-formula", g("diet-enteral-formula"))} />
                  </Isian>
                  {([
                    ["volumeMl", "Volume / pemberian", "mL", "volumeMl", true],
                    ["frekuensi", "Frekuensi / hari", "kali", "frekuensiEnteral", true],
                    ["densitas", "Densitas", "kkal/mL", "densitas", false],
                  ] as const).map(([kunci, label, sat, field, wajib]) => (
                    <Isian key={kunci} id={`diet-enteral-${kunci}`} label={label} wajib={wajib} galat={g(`diet-enteral-${kunci}`)}>
                      <div className="relative">
                        <Input id={`diet-enteral-${kunci}`} inputMode="decimal" className="h-8 pr-14 text-xs tabular-nums" value={form[field]} onChange={(e) => set(field, e.target.value)} {...ariaGalat(`diet-enteral-${kunci}`, g(`diet-enteral-${kunci}`))} />
                        <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-slate-500">{sat}</span>
                      </div>
                    </Isian>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-[12rem_1fr] sm:items-end">
                  <Isian id="diet-enteral-kecepatanMlJam" label="Kecepatan (kontinu)" galat={g("diet-enteral-kecepatanMlJam")}>
                    <div className="relative">
                      <Input id="diet-enteral-kecepatanMlJam" inputMode="decimal" className="h-8 pr-14 text-xs tabular-nums" value={form.kecepatan} onChange={(e) => set("kecepatan", e.target.value)} />
                      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-slate-500">mL/jam</span>
                    </div>
                  </Isian>
                  <p className="text-xs text-sky-900" aria-live="polite">
                    {energiEnteral ? <>Perkiraan energi dari formula: <strong className="tabular-nums">{fmtAngka(energiEnteral)} kkal/hari</strong></> : "Isi volume, frekuensi dan densitas untuk melihat perkiraan energi."}
                  </p>
                </div>
              </fieldset>
            )}

            <div className="grid gap-4 sm:grid-cols-[auto_auto_1fr] sm:items-end">
              <Stepper id="diet-frek-utama" label="Makan utama / hari" nilai={form.frekuensiUtama} onUbah={(n) => set("frekuensiUtama", n)} />
              <Stepper id="diet-frek-selingan" label="Selingan / hari" nilai={form.frekuensiSelingan} onUbah={(n) => set("frekuensiSelingan", n)} />
              <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><Utensils className="size-3" aria-hidden="true" />Dipetakan ke jadwal pemberian (oralDiet.schedule).</p>
            </div>

            <fieldset className="grid gap-2">
              <legend className="mb-1 flex flex-wrap items-center gap-x-2 text-xs font-medium text-slate-700">
                Target zat gizi per hari <span className="font-normal text-slate-500">(opsional)</span>
              </legend>
              {saran && (
                <p className="flex flex-wrap items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                  <Info className="size-3 text-sky-600" aria-hidden="true" />
                  Kisaran awal untuk BB {fmtAngka(bbKg ?? 0)} kg: energi {fmtAngka(saran.energi[0])}–{fmtAngka(saran.energi[1])} kkal, protein {saran.protein[0]}–{saran.protein[1]} g. Sesuaikan dengan kondisi klinis.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {ZAT_GIZI.map((z) => (
                  <Isian key={z.key} id={`diet-target-${z.key}`} label={z.label} galat={g(`diet-target-${z.key}`)}>
                    <div className="relative">
                      <Input id={`diet-target-${z.key}`} inputMode="decimal" className="h-8 pr-10 text-xs tabular-nums" value={form.target[z.key]}
                        onChange={(e) => set("target", { ...form.target, [z.key]: e.target.value })} {...ariaGalat(`diet-target-${z.key}`, g(`diet-target-${z.key}`))} />
                      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-slate-500">{z.satuan}</span>
                    </div>
                  </Isian>
                ))}
              </div>
            </fieldset>
          </>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Isian id="diet-pantangan" label="Pantangan / makanan dihindari" hint="Termasuk alergi makanan yang tercatat di asesmen.">
            <Textarea id="diet-pantangan" rows={2} value={form.pantangan} onChange={(e) => set("pantangan", e.target.value)} />
          </Isian>
          <Isian id="diet-instruksi" label="Instruksi tambahan" hint="Mis. batas cairan, porsi kecil sering, posisi saat makan.">
            <Textarea id="diet-instruksi" rows={2} value={form.instruksi} onChange={(e) => set("instruksi", e.target.value)} />
          </Isian>
        </div>
        <p id="diet-puasa-ket" className="sr-only">Puasa menghentikan pemberian makan per oral sampai ada instruksi baru.</p>
      </div>
    </DialogIsian>
  );
}
