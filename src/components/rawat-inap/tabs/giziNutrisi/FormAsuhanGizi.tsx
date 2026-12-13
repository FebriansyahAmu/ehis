"use client";

// Form asuhan gizi PAGT (ADIME) oleh dietisien: Asesmen (antropometri, biokimia, klinis, riwayat
// gizi) → GLIM → Diagnosis gizi format PES (terminologi IDNT) → Intervensi → Monitoring & evaluasi.
// Validasi = schema Zod server (AsuhanGiziInput). BB/TB awal diambil dari TTV terakhir.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Plus, Trash2, Info, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker, DateTimePicker } from "@/components/shared/inputs";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import { kategoriImt } from "@/lib/pemeriksaan/fisik/katalogFisik";
import {
  DIAGNOSIS_BY_KODE, DIAGNOSIS_GIZI, DOMAIN_DIAGNOSIS_LABEL, GLIM_ETIOLOGI, GLIM_FENOTIP, hitungImt, nilaiGlim, saranKebutuhan,
  type GlimEtiologi, type GlimFenotip, type Keparahan,
} from "@/lib/gizi/katalogGizi";
import { AsuhanGiziInput } from "@/lib/schemas/gizi/giziNutrisi";
import { ChipPilih, Lencana, Segmen, fmtAngka } from "./giziUi";
import { DialogIsian, Isian, RingkasanGalat, ariaGalat } from "./DialogIsian";

interface Pes { kode: string; masalah: string; etiologi: string; tanda: string }
interface FormAsuhan {
  waktu: string;
  bb: string; tb: string; lla: string; bbBiasa: string;
  biokimia: string; klinis: string; riwayatGizi: string; riwayatPersonal: string;
  fenotip: GlimFenotip[]; etiologi: GlimEtiologi[]; keparahan: Keparahan | null;
  energi: string; protein: string; cairan: string;
  diagnosis: Pes[];
  tujuan: string; rencana: string; edukasi: boolean; konseling: boolean;
  indikator: string; evaluasiTanggal: string;
}

const pesKosong = (): Pes => ({ kode: "", masalah: "", etiologi: "", tanda: "" });
const teks = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
function kosong(bb: number | null, tb: number | null): FormAsuhan {
  return {
    waktu: toLocalInputValue(new Date().toISOString()),
    bb: teks(bb), tb: teks(tb), lla: "", bbBiasa: "",
    biokimia: "", klinis: "", riwayatGizi: "", riwayatPersonal: "",
    fenotip: [], etiologi: [], keparahan: null,
    energi: "", protein: "", cairan: "",
    diagnosis: [pesKosong()],
    tujuan: "", rencana: "", edukasi: false, konseling: false,
    indikator: "", evaluasiTanggal: "",
  };
}

function angka(s: string): number | undefined {
  const t = s.trim().replace(",", ".");
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

function keInput(f: FormAsuhan): AsuhanGiziInput {
  const opt = (s: string) => s.trim() || undefined;
  return {
    waktu: localInputToIso(f.waktu),
    bb: angka(f.bb), tb: angka(f.tb), lla: angka(f.lla), bbBiasa: angka(f.bbBiasa),
    biokimia: opt(f.biokimia), klinis: opt(f.klinis), riwayatGizi: opt(f.riwayatGizi), riwayatPersonal: opt(f.riwayatPersonal),
    glimFenotip: f.fenotip, glimEtiologi: f.etiologi, keparahan: f.keparahan ?? undefined,
    kebutuhanEnergi: angka(f.energi), kebutuhanProtein: angka(f.protein), kebutuhanCairan: angka(f.cairan),
    diagnosis: f.diagnosis.map((d) => ({ kode: opt(d.kode), masalah: d.masalah.trim(), etiologi: d.etiologi.trim(), tanda: d.tanda.trim() })),
    tujuan: opt(f.tujuan), rencana: opt(f.rencana), edukasi: f.edukasi, konseling: f.konseling,
    indikatorMonev: opt(f.indikator), evaluasiTanggal: f.evaluasiTanggal || undefined,
  };
}

const ID_FIELD: Record<string, string> = {
  bb: "ag-bb", tb: "ag-tb", lla: "ag-lla", bbBiasa: "ag-bbBiasa", keparahan: "ag-keparahan",
  kebutuhanEnergi: "ag-energi", kebutuhanProtein: "ag-protein", kebutuhanCairan: "ag-cairan", diagnosis: "ag-dx-0-masalah",
};
function idGalat(path: PropertyKey[]): string {
  const [a, b, c] = path.map(String);
  if (a === "diagnosis" && b !== undefined && c) return `ag-dx-${b}-${c}`;
  return ID_FIELD[a] ?? `ag-${a}`;
}

function Kelompok({ huruf, judul, ket, children }: { huruf: string; judul: string; ket: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-xl border border-slate-200 p-4">
      <legend className="flex items-center gap-2 px-1">
        <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-md bg-emerald-50 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">{huruf}</span>
        <span className="text-sm font-semibold text-slate-800">{judul}</span>
        <span className="hidden text-xs font-normal text-slate-500 sm:inline">— {ket}</span>
      </legend>
      {children}
    </fieldset>
  );
}

function InputSatuan({ id, satuan, value, onChange, galat }: { id: string; satuan: string; value: string; onChange: (v: string) => void; galat?: string }) {
  return (
    <div className="relative">
      <Input id={id} inputMode="decimal" className="h-8 pr-12 text-xs tabular-nums" value={value} onChange={(e) => onChange(e.target.value)} {...ariaGalat(id, galat)} />
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-slate-500">{satuan}</span>
    </div>
  );
}

export function FormAsuhanGizi({
  open, onOpenChange, bbTtv, tbTtv, umur, onSimpan,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  bbTtv: number | null;
  tbTtv: number | null;
  umur?: number;
  onSimpan: (input: AsuhanGiziInput) => Promise<boolean>;
}) {
  const [form, setForm] = useState<FormAsuhan>(() => kosong(bbTtv, tbTtv));
  const [awal, setAwal] = useState(form);
  const [tampilGalat, setTampilGalat] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    if (!open) return;
    const f = kosong(bbTtv, tbTtv);
    setForm(f); setAwal(f); setTampilGalat(false);
  }, [open, bbTtv, tbTtv]);

  const set = <K extends keyof FormAsuhan>(k: K, v: FormAsuhan[K]) => setForm((p) => ({ ...p, [k]: v }));
  const setDx = (i: number, patch: Partial<Pes>) => set("diagnosis", form.diagnosis.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const berubah = JSON.stringify({ ...form, waktu: "" }) !== JSON.stringify({ ...awal, waktu: "" });

  const hasil = useMemo(() => AsuhanGiziInput.safeParse(keInput(form)), [form]);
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
  const g = (k: string) => galatList.find((x) => x.kunci === k)?.pesan;
  const lompat = (k: string) => document.getElementById(k)?.focus();

  const bb = angka(form.bb), tb = angka(form.tb), bbBiasa = angka(form.bbBiasa);
  const imt = hitungImt(bb, tb);
  const katImt = imt ? kategoriImt(imt) : null;
  const turun = bb && bbBiasa && bbBiasa > 0 && Number.isFinite(bb) ? Math.round(((bbBiasa - bb) / bbBiasa) * 1000) / 10 : null;
  const glim = nilaiGlim(form.fenotip, form.etiologi);
  const saran = saranKebutuhan(bb && Number.isFinite(bb) ? bb : null);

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

  const toggle = <T extends string>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <DialogIsian
      open={open} onOpenChange={onOpenChange} lebar="sm:max-w-4xl"
      judul="Asuhan gizi (PAGT)"
      ket="Asesmen, diagnosis, intervensi, serta monitoring dan evaluasi gizi oleh dietisien."
      berubah={berubah} sibuk={sibuk} labelSimpan="Simpan asuhan" onSimpan={simpan}
      galat={<RingkasanGalat galat={galatList} onLompat={lompat} />}
    >
      <div className="grid gap-4">
        <div className="grid gap-1 sm:max-w-xs">
          <span className="text-xs font-medium text-slate-700">Waktu asuhan</span>
          <DateTimePicker value={form.waktu} onChange={(v) => set("waktu", v)} />
        </div>

        <Kelompok huruf="A" judul="Asesmen gizi" ket="data objektif & riwayat">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Isian id="ag-bb" label="Berat badan" galat={g("ag-bb")} hint={bbTtv ? "Dari TTV terakhir" : undefined}>
              <InputSatuan id="ag-bb" satuan="kg" value={form.bb} onChange={(v) => set("bb", v)} galat={g("ag-bb")} />
            </Isian>
            <Isian id="ag-tb" label="Tinggi badan" galat={g("ag-tb")}>
              <InputSatuan id="ag-tb" satuan="cm" value={form.tb} onChange={(v) => set("tb", v)} galat={g("ag-tb")} />
            </Isian>
            <Isian id="ag-lla" label="Lingkar lengan atas" galat={g("ag-lla")} hint="Bila BB/TB tak dapat diukur">
              <InputSatuan id="ag-lla" satuan="cm" value={form.lla} onChange={(v) => set("lla", v)} galat={g("ag-lla")} />
            </Isian>
            <Isian id="ag-bbBiasa" label="BB 3–6 bulan lalu" galat={g("ag-bbBiasa")}>
              <InputSatuan id="ag-bbBiasa" satuan="kg" value={form.bbBiasa} onChange={(v) => set("bbBiasa", v)} galat={g("ag-bbBiasa")} />
            </Isian>
          </div>
          <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600" aria-live="polite">
            <Scale className="size-3.5 text-slate-400" aria-hidden="true" />
            {imt && katImt ? <>IMT <strong className="tabular-nums">{imt.toLocaleString("id-ID")}</strong>
              <Lencana nada={katImt.nada === "normal" ? "aman" : katImt.nada === "waspada" ? "waspada" : "bahaya"}>{katImt.label}</Lencana></> : "IMT dihitung otomatis dari BB dan TB."}
            {turun !== null && turun > 0 && <Lencana nada={turun > 10 ? "bahaya" : turun > 5 ? "waspada" : "netral"}>BB turun {turun.toLocaleString("id-ID")}%</Lencana>}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Isian id="ag-biokimia" label="Biokimia" hint="Lab terkait gizi: albumin, Hb, elektrolit, GDS, ureum/kreatinin.">
              <Textarea id="ag-biokimia" rows={2} value={form.biokimia} onChange={(e) => set("biokimia", e.target.value)} />
            </Isian>
            <Isian id="ag-klinis" label="Fisik / klinis" hint="Edema, wasting otot, mual, muntah, gangguan menelan.">
              <Textarea id="ag-klinis" rows={2} value={form.klinis} onChange={(e) => set("klinis", e.target.value)} />
            </Isian>
            <Isian id="ag-riwayatGizi" label="Riwayat gizi" hint="Pola dan asupan sebelum masuk RS (recall 24 jam), alergi & pantangan.">
              <Textarea id="ag-riwayatGizi" rows={2} value={form.riwayatGizi} onChange={(e) => set("riwayatGizi", e.target.value)} />
            </Isian>
            <Isian id="ag-riwayatPersonal" label="Riwayat personal" hint="Sosial-ekonomi, aktivitas, obat yang memengaruhi gizi.">
              <Textarea id="ag-riwayatPersonal" rows={2} value={form.riwayatPersonal} onChange={(e) => set("riwayatPersonal", e.target.value)} />
            </Isian>
          </div>

          <div className="grid gap-2 rounded-lg bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">Kriteria malnutrisi GLIM</span>
              {glim.malnutrisi ? <Lencana nada="bahaya">Malnutrisi</Lencana>
                : glim.kurang ? <Lencana nada="waspada">{glim.kurang}</Lencana>
                : <Lencana nada="netral" titik={false}>Belum dinilai</Lencana>}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {([["Fenotip", GLIM_FENOTIP, form.fenotip, "fenotip"], ["Etiologi", GLIM_ETIOLOGI, form.etiologi, "etiologi"]] as const).map(([judul, daftar, pilih, kunci]) => (
                <div key={kunci} role="group" aria-label={`Kriteria ${judul.toLowerCase()}`} className="grid gap-1.5">
                  <span className="text-[11px] font-medium text-slate-600">{judul} (≥ 1)</span>
                  {daftar.map((k) => (
                    <label key={k.key} className="flex cursor-pointer items-start gap-2 rounded-md bg-white px-2 py-1.5 text-xs ring-1 ring-slate-200 has-checked:ring-emerald-300 has-checked:bg-emerald-50/50">
                      <input type="checkbox" className="mt-0.5 size-3.5 accent-emerald-700"
                        checked={(pilih as readonly string[]).includes(k.key)}
                        onChange={() => kunci === "fenotip" ? set("fenotip", toggle(form.fenotip, k.key as GlimFenotip)) : set("etiologi", toggle(form.etiologi, k.key as GlimEtiologi))} />
                      <span><span className="font-medium text-slate-800">{k.label}</span><span className="block text-[11px] text-slate-500">{k.ket}</span></span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            {glim.malnutrisi && (
              <div className="grid gap-1">
                <span className="text-xs font-medium text-slate-700">Derajat malnutrisi<span className="text-red-600" aria-hidden="true"> *</span></span>
                <Segmen label="Derajat malnutrisi" idPertama="ag-keparahan" value={form.keparahan} onChange={(v) => set("keparahan", v)}
                  opsi={[{ value: "sedang", label: "Sedang (tahap 1)", dot: "bg-amber-500" }, { value: "berat", label: "Berat (tahap 2)", dot: "bg-red-500" }]} />
                {g("ag-keparahan") ? <p className="text-[11px] text-red-700"><span className="sr-only">Galat: </span>{g("ag-keparahan")}</p>
                  : <p className="text-[11px] text-slate-500">Berat bila BB turun &gt; 10% dalam 6 bulan (&gt; 20% lebih dari 6 bulan), IMT sangat rendah{umur && umur >= 70 ? " untuk usia lanjut" : ""}, atau massa otot berkurang berat.</p>}
              </div>
            )}
          </div>
        </Kelompok>

        <Kelompok huruf="D" judul="Diagnosis gizi" ket="format PES: problem — etiologi — tanda/gejala">
          {form.diagnosis.map((d, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="grid min-w-56 flex-1 gap-1">
                  <span className="text-xs font-medium text-slate-700">Terminologi (opsional)</span>
                  <Select value={d.kode || undefined} onValueChange={(v) => setDx(i, { kode: v, masalah: d.masalah || DIAGNOSIS_BY_KODE[v]?.label || "" })}>
                    <SelectTrigger size="sm" className="h-8 w-full text-xs" aria-label={`Terminologi diagnosis ${i + 1}`}><SelectValue placeholder="Pilih dari daftar IDNT" /></SelectTrigger>
                    <SelectContent data-accent="emerald">
                      {Object.entries(DOMAIN_DIAGNOSIS_LABEL).map(([dom, lbl]) => (
                        <SelectGroup key={dom}>
                          <SelectLabel>{dom} · {lbl}</SelectLabel>
                          {DIAGNOSIS_GIZI.filter((x) => x.domain === dom).map((x) => (
                            <SelectItem key={x.kode} value={x.kode} className="text-xs"><span className="tabular-nums text-slate-500">{x.kode}</span> {x.label}</SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {form.diagnosis.length > 1 && (
                  <Button type="button" size="icon-xs" variant="ghost" aria-label={`Hapus diagnosis ${i + 1}`} onClick={() => set("diagnosis", form.diagnosis.filter((_, j) => j !== i))}><Trash2 /></Button>
                )}
              </div>
              <div className="grid gap-2 md:grid-cols-3">
                {(["masalah", "etiologi", "tanda"] as const).map((f) => {
                  const id = `ag-dx-${i}-${f}`;
                  const label = f === "masalah" ? "Problem (P)" : f === "etiologi" ? "Etiologi (E) — berkaitan dengan" : "Tanda/gejala (S) — ditandai dengan";
                  return (
                    <Isian key={f} id={id} label={label} wajib galat={g(id)}>
                      <Textarea id={id} rows={2} className="text-xs" value={d[f]} onChange={(e) => setDx(i, { [f]: e.target.value } as Partial<Pes>)} {...ariaGalat(id, g(id))} />
                    </Isian>
                  );
                })}
              </div>
              {d.masalah && d.etiologi && d.tanda && (
                <p className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                  <span className="font-medium">{d.masalah}</span> berkaitan dengan {d.etiologi}, ditandai dengan {d.tanda}.
                </p>
              )}
            </div>
          ))}
          {form.diagnosis.length < 5 && (
            <Button type="button" size="xs" variant="outline" className="w-fit" onClick={() => set("diagnosis", [...form.diagnosis, pesKosong()])}><Plus />Tambah diagnosis</Button>
          )}
        </Kelompok>

        <Kelompok huruf="I" judul="Intervensi gizi" ket="kebutuhan, tujuan, rencana">
          {saran && (
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
              <Info className="size-3 text-sky-600" aria-hidden="true" />
              Kisaran awal: energi {fmtAngka(saran.energi[0])}–{fmtAngka(saran.energi[1])} kkal, protein {saran.protein[0]}–{saran.protein[1]} g per hari.
              <Button type="button" size="xs" variant="link" className="h-auto px-0 text-[11px]"
                onClick={() => { set("energi", String(saran.energi[0])); set("protein", String(saran.protein[0])); }}>Pakai batas bawah</Button>
            </p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <Isian id="ag-energi" label="Energi" galat={g("ag-energi")}><InputSatuan id="ag-energi" satuan="kkal" value={form.energi} onChange={(v) => set("energi", v)} galat={g("ag-energi")} /></Isian>
            <Isian id="ag-protein" label="Protein" galat={g("ag-protein")}><InputSatuan id="ag-protein" satuan="g" value={form.protein} onChange={(v) => set("protein", v)} galat={g("ag-protein")} /></Isian>
            <Isian id="ag-cairan" label="Cairan" galat={g("ag-cairan")}><InputSatuan id="ag-cairan" satuan="mL" value={form.cairan} onChange={(v) => set("cairan", v)} galat={g("ag-cairan")} /></Isian>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Isian id="ag-tujuan" label="Tujuan"><Textarea id="ag-tujuan" rows={2} value={form.tujuan} onChange={(e) => set("tujuan", e.target.value)} placeholder="Terukur, mis. asupan ≥ 80% kebutuhan dalam 3 hari" /></Isian>
            <Isian id="ag-rencana" label="Rencana / preskripsi diet" hint="Instruksi diet resmi tetap dibuat di sub-tab Instruksi diet.">
              <Textarea id="ag-rencana" rows={2} value={form.rencana} onChange={(e) => set("rencana", e.target.value)} />
            </Isian>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ChipPilih aktif={form.edukasi} onClick={() => set("edukasi", !form.edukasi)}>Edukasi gizi</ChipPilih>
            <ChipPilih aktif={form.konseling} onClick={() => set("konseling", !form.konseling)}>Konseling gizi</ChipPilih>
          </div>
        </Kelompok>

        <Kelompok huruf="M" judul="Monitoring & evaluasi" ket="indikator dan jadwal evaluasi">
          <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
            <Isian id="ag-indikator" label="Indikator yang dipantau">
              <Textarea id="ag-indikator" rows={2} value={form.indikator} onChange={(e) => set("indikator", e.target.value)} placeholder="Mis. sisa makan, BB, edema, albumin" />
            </Isian>
            <div className="grid content-start gap-1">
              <label htmlFor="ag-evaluasiTanggal" className="text-xs font-medium text-slate-700">Evaluasi berikutnya</label>
              <DatePicker id="ag-evaluasiTanggal" value={form.evaluasiTanggal} onChange={(v) => set("evaluasiTanggal", v)} />
            </div>
          </div>
        </Kelompok>
      </div>
      <span className="sr-only" aria-live="polite">{glim.malnutrisi ? "Kriteria GLIM terpenuhi: malnutrisi" : ""}</span>
    </DialogIsian>
  );
}
