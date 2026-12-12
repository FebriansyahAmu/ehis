"use client";

// Tab Pemeriksaan Fisik — SATU komponen untuk IGD, Rawat Inap & Rawat Jalan (beda unit lewat props).
// Sub-tab: Pemeriksaan (status generalis + per sistem) · Status lokalis · Penunjang (bedside, sudah
// shadcn) · Riwayat (perjalanan pasien lintas pemeriksaan/kunjungan).
// kunjunganId UUID → DB (medicalrecord.PemeriksaanFisik append-only); selain itu demo lokal.
// Pemeriksaan baru selalu mulai kosong ("tidak diperiksa"); draf bertahan saat pindah tab rekam medis.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, FlaskConical, History, MapPin, Stethoscope, User } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/ui/utils";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { DateTimePicker } from "@/components/shared/inputs";
import { listPetugasKunjungan } from "@/lib/api/penugasanRuangan";
import { listObservasi, type ObservationDTO } from "@/lib/api/observation";
import {
  getPemeriksaanFisik, createPemeriksaanFisik, type PemeriksaanFisikDTO,
} from "@/lib/api/pemeriksaan/pemeriksaanFisik";
import type { KonteksPasien } from "@/lib/pemeriksaan/penunjang";
import { PenunjangPane } from "./penunjang/PenunjangPane";
import {
  ambilDraf, formBerubah, formKosong, galatForm, hapusDraf, keInput, salinAbnormal, simpanDraf, type FormFisik,
} from "./fisik/fisikForm";
import { FormPemeriksaan } from "./fisik/FormPemeriksaan";
import { PanelSamping } from "./fisik/PanelSamping";
import { StatusLokalisPane } from "./fisik/StatusLokalisPane";
import { RiwayatPemeriksaan } from "./fisik/RiwayatPemeriksaan";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Sub = "fisik" | "lokalis" | "penunjang" | "riwayat";
const SUB: { v: Sub; label: string; Icon: IconComponent }[] = [
  { v: "fisik", label: "Pemeriksaan", Icon: Stethoscope },
  { v: "lokalis", label: "Status lokalis", Icon: MapPin },
  { v: "penunjang", label: "Penunjang", Icon: FlaskConical },
  { v: "riwayat", label: "Riwayat", Icon: History },
];

export interface PemeriksaanFisikTabProps {
  kunjunganId: string;
  /** DPJP header unit — pilihan dokter bila roster ruangan kosong. */
  dokterFallback?: string;
  unit: "IGD" | "RawatInap" | "RawatJalan";
  umur?: number;
  jenisKelamin?: "L" | "P";
}

/** Elemen tujuan fokus untuk kunci galat. */
function targetGalat(kunci: string): HTMLElement | null {
  if (kunci.startsWith("sistem.")) {
    const k = kunci.slice(7);
    return document.getElementById(`sistem-${k}-uraian`) ?? document.getElementById(`sistem-${k}`);
  }
  if (kunci === "sistem") return document.getElementById("sistem-kulit") ?? document.getElementById("pf-sistem");
  return document.getElementById("pf-meta");
}

export default function PemeriksaanFisikTab({ kunjunganId, dokterFallback, unit, umur, jenisKelamin }: PemeriksaanFisikTabProps) {
  const { session, can } = useSession();
  const isPersisted = UUID_RE.test(kunjunganId);
  const bisaUbah = !isPersisted || can("clinical.pemeriksaan", "create");
  const dpjp = dokterFallback && dokterFallback !== "—" ? dokterFallback : "";
  const pencatat = session?.namaTampil ?? "";

  const [sub, setSub] = useState<Sub>("fisik");
  const [dikunjungi, setDikunjungi] = useState<Set<Sub>>(() => new Set<Sub>(["fisik"]));
  const [form, setFormState] = useState<FormFisik>(() => ambilDraf(kunjunganId) ?? formKosong(dpjp));
  const [tampilGalat, setTampilGalat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [versi, setVersi] = useState(0);
  const [terakhir, setTerakhir] = useState<PemeriksaanFisikDTO | null>(null);
  const [jumlah, setJumlah] = useState(0);
  const [demo, setDemo] = useState<PemeriksaanFisikDTO[]>([]);
  const [roster, setRoster] = useState<string[]>([]);
  const [ttv, setTtv] = useState<{ row: ObservationDTO | null; siap: boolean }>({ row: null, siap: !isPersisted });

  const setForm = useCallback((fn: (f: FormFisik) => FormFisik) => {
    setFormState((f) => { const n = fn(f); simpanDraf(kunjunganId, n); return n; });
  }, [kunjunganId]);

  const berubah = formBerubah(form, formKosong(dpjp));
  const galatList = useMemo(() => (tampilGalat ? galatForm(form) : []), [tampilGalat, form]);
  const galatMap = useMemo(() => Object.fromEntries(galatList.map((g) => [g.kunci, g.pesan])), [galatList]);
  const konteks = useMemo<KonteksPasien>(() => ({ umur, jk: jenisKelamin }), [umur, jenisKelamin]);

  // Roster dokter + TTV terakhir (sekali per kunjungan).
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    listPetugasKunjungan(kunjunganId, "Dokter", ac.signal)
      .then((items) => setRoster(items.map((p) => p.namaTampil)))
      .catch(() => { /* tanpa izin / roster kosong → pakai DPJP header */ });
    listObservasi(kunjunganId, ac.signal)
      .then((rows) => {
        const row = [...rows].sort((a, b) => b.waktuObservasi.localeCompare(a.waktuObservasi))[0] ?? null;
        setTtv({ row, siap: true });
      })
      .catch(() => { if (!ac.signal.aborted) setTtv({ row: null, siap: true }); });
    return () => ac.abort();
  }, [isPersisted, kunjunganId]);

  // Pemeriksaan terakhir (untuk "salin temuan abnormal") + jumlah riwayat; dimuat ulang tiap simpan.
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getPemeriksaanFisik(kunjunganId, ac.signal)
      .then((rows) => { setTerakhir(rows[0] ?? null); setJumlah(rows.length); })
      .catch((e) => { if (!ac.signal.aborted) toast.error("Gagal memuat pemeriksaan fisik", e instanceof ApiError ? e.message : undefined); });
    return () => ac.abort();
  }, [isPersisted, kunjunganId, versi]);

  // Peringatan meninggalkan halaman saat isian belum disimpan.
  useEffect(() => {
    if (!berubah) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [berubah]);

  const opsiDokter = useMemo(() => {
    const s = new Set(roster);
    if (dpjp) s.add(dpjp);
    if (form.dokter) s.add(form.dokter);
    return [...s].sort((a, b) => a.localeCompare(b, "id"));
  }, [roster, dpjp, form.dokter]);

  function lompat(kunci: string) {
    const el = targetGalat(kunci);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }

  function gantiSub(v: string) {
    const s = v as Sub;
    setSub(s);
    setDikunjungi((d) => (d.has(s) ? d : new Set(d).add(s)));
  }

  async function simpan() {
    if (sibuk || !bisaUbah) return;
    const g = galatForm(form);
    if (g.length) { setTampilGalat(true); requestAnimationFrame(() => lompat(g[0].kunci)); return; }
    const input = keInput(form);
    setSibuk(true);
    try {
      let dto: PemeriksaanFisikDTO;
      if (isPersisted) {
        dto = await createPemeriksaanFisik(kunjunganId, input);
        toast.success("Pemeriksaan fisik tersimpan");
      } else {
        const now = new Date().toISOString();
        dto = {
          id: `demo-${Date.now()}`, kunjunganId, unit, noKunjungan: "Demo", waktuPemeriksaan: input.waktuPemeriksaan ?? now,
          dokter: form.dokter, perawat: pencatat, ku: form.ku, kesadaran: form.kesadaran, gizi: form.gizi,
          orientasi: form.orientasi, catatanGeneralis: form.catatanGeneralis, sistem: form.sistem,
          temuanAbnormal: [], temuanLain: [], catatanUmum: form.kesimpulan, createdAt: now,
        };
        setDemo((d) => [dto, ...d]);
        toast.info("Pasien demo — pemeriksaan tidak disimpan ke database");
      }
      setTerakhir(dto);
      setJumlah((n) => n + 1);
      hapusDraf(kunjunganId);
      setFormState(formKosong(form.dokter || dpjp));
      setTampilGalat(false);
      setVersi((v) => v + 1);
      gantiSub("riwayat");
    } catch (e) {
      toast.error("Gagal menyimpan pemeriksaan", e instanceof ApiError ? e.message : undefined);
    } finally {
      setSibuk(false);
    }
  }

  function kosongkan() {
    hapusDraf(kunjunganId);
    setFormState(formKosong(form.dokter || dpjp));
    setTampilGalat(false);
  }

  const nRiwayat = isPersisted ? jumlah : demo.length;

  return (
    <div data-accent="sky" className="@container flex flex-col gap-3">
      <Tabs value={sub} onValueChange={gantiSub} className="gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200 bg-white px-4 pt-2 shadow-xs">
          <h2 className="flex items-center gap-1.5 py-1 text-sm font-semibold text-slate-800">
            <Activity aria-hidden="true" className="size-4 text-sky-600" /> Pemeriksaan fisik
          </h2>
          <div className="-mb-px w-full overflow-x-auto [scrollbar-width:none] @xl:ml-auto @xl:w-auto">
            <TabsList variant="line" aria-label="Bagian pemeriksaan fisik" className="h-9 w-max gap-1">
              {SUB.map(({ v, label, Icon }) => (
                <TabsTrigger key={v} value={v}
                  className={cn(
                    "flex-none px-2.5 text-xs text-slate-500 hover:text-slate-800 data-[state=active]:text-sky-800",
                    "after:h-0 after:border-b-2 after:border-sky-600 after:bg-transparent",
                  )}>
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                  {v === "riwayat" && nRiwayat > 0 && <span className="text-[10px] tabular-nums text-slate-400">{nRiwayat}</span>}
                  {v === "fisik" && berubah && <span className="size-1.5 rounded-full bg-amber-500" aria-label="ada isian belum disimpan" />}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </div>

        <TabsContent value="fisik">
          <div
            className="grid items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_17rem]"
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void simpan(); } }}
          >
            <div className="flex min-w-0 flex-col gap-3">
              <section id="pf-meta" tabIndex={-1} aria-label="Waktu dan pemeriksa"
                className="grid gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs outline-none @2xl:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-slate-600">Waktu pemeriksaan</Label>
                  <DateTimePicker value={form.waktu} onChange={(w) => setForm((f) => ({ ...f, waktu: w }))} className="w-full text-xs" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pf-dokter" className="text-xs font-medium text-slate-600">Dokter pemeriksa</Label>
                  <Select value={form.dokter || undefined} onValueChange={(d) => setForm((f) => ({ ...f, dokter: d }))}>
                    <SelectTrigger id="pf-dokter" size="sm" className="w-full text-xs">
                      <SelectValue placeholder="Pilih dokter ruangan" />
                    </SelectTrigger>
                    <SelectContent data-accent="sky">
                      {opsiDokter.length === 0
                        ? <div className="px-2 py-1.5 text-xs text-slate-500">Belum ada dokter ditugaskan di ruangan ini</div>
                        : opsiDokter.map((d) => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-600">Dicatat oleh</p>
                  <p className="flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700">
                    <User aria-hidden="true" className="size-3.5 text-slate-400" />
                    <span className="truncate">{pencatat || "Akun login"}</span>
                  </p>
                </div>
              </section>

              <FormPemeriksaan
                form={form}
                setForm={setForm}
                galat={galatMap}
                ttv={ttv.row}
                bisaSalin={!!terakhir && Object.values(terakhir.sistem).some((h) => h.status === "abnormal")}
                onSalinAbnormal={() => {
                  if (!terakhir) return;
                  setForm((f) => salinAbnormal(f, terakhir));
                  toast.info("Temuan abnormal terakhir disalin", "Nilai ulang setiap sistem sebelum menyimpan");
                }}
              />
            </div>

            <PanelSamping
              ttv={ttv.row}
              ttvMemuat={!ttv.siap}
              form={form}
              galatList={galatList}
              simpan={() => void simpan()}
              sibuk={sibuk}
              bisaSimpan={bisaUbah}
              berubah={berubah}
              onReset={kosongkan}
              onLompat={lompat}
            />
          </div>
        </TabsContent>

        <TabsContent value="lokalis" forceMount={dikunjungi.has("lokalis") || undefined} className="data-[state=inactive]:hidden">
          <StatusLokalisPane kunjunganId={kunjunganId} isPersisted={isPersisted} bisaUbah={bisaUbah} />
        </TabsContent>

        <TabsContent value="penunjang" forceMount={dikunjungi.has("penunjang") || undefined} className="data-[state=inactive]:hidden">
          <PenunjangPane kunjunganId={kunjunganId} isPersisted={isPersisted} konteks={konteks} />
        </TabsContent>

        <TabsContent value="riwayat">
          <RiwayatPemeriksaan kunjunganId={kunjunganId} isPersisted={isPersisted} versi={versi} demo={demo} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
