"use client";

// Dialog Triase IGD (shadcn Dialog) — pengkajian triase untuk kunjungan IGD terdaftar, disimpan ke
// rekam medis (POST /kunjungan/:id/triase, append + sinkron level kunjungan). Dibuka dari kartu
// pasien (pasien terpilih) atau dari kepala halaman (langkah pilih pasien dulu). Triase ulang memuat
// pengkajian terakhir sebagai titik awal; waktu & perawat diganti yang sekarang.
//
// Tata letak: kepala (pasien + level terpilih) · navigasi bagian dengan penanda lengkap (kolom kiri
// di wadah lebar, baris bergulir di wadah sempit) · isi bergulir · kaki lengket (progres + simpan).
// Validasi saat simpan: galat tampil per isian & fokus pindah ke isian kosong pertama (tombol Simpan
// tidak dinonaktifkan untuk validasi). Isian belum disimpan → tutup dialog meminta konfirmasi di kaki
// (Escape, klik luar, tombol tutup, Batal), tanpa memindahkan tombol di bawah penunjuk.
// Ctrl/⌘+Enter = simpan. Komponen shadcn: Dialog · Alert · Button · Spinner · Skeleton.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, CircleCheck, Save, Siren } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { useSessionOptional } from "@/contexts/SessionContext";
import { ApiError } from "@/lib/api/client";
import { getTriase, saveTriase, type TriaseDTO } from "@/lib/api/triase";
import { listPetugasKunjungan } from "@/lib/api/penugasanRuangan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { PENJAMIN_LABEL, TRIASE_CFG, type IgdItem } from "../igdLanding";
import { TriaseLencana } from "../igdUi";
import { PilihPasienTriase } from "./PilihPasienTriase";
import { SeksiKedatangan, SeksiKeluhan, SeksiSurvey } from "./SeksiTriase";
import { KeputusanTriase } from "./KeputusanTriase";
import {
  BAGIAN, WAJIB, bagianLengkap, cekGalat, formDariDto, formKosong, idIsian, isiKosong, keInput, kondisiKritis,
  type Bagian, type FormTriase, type Kunci, type SetForm,
} from "./triaseForm";

export function TriaseDialog({
  open, pasien, kandidat, now, onClose, onTersimpan,
}: {
  open: boolean;
  /** Pasien terpilih (dari kartu). null = pilih dulu dari kandidat. */
  pasien: IgdItem | null;
  kandidat: readonly IgdItem[];
  now: number;
  onClose: () => void;
  onTersimpan: (it: IgdItem, dto: TriaseDTO) => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const minta = useCallback((o: boolean) => {
    if (o || sibuk) return;
    if (dirty) { setKonfirmasi(true); return; }
    onClose();
  }, [dirty, sibuk, onClose]);

  return (
    <Dialog open={open} onOpenChange={minta}>
      <DialogContent
        data-accent="sky"
        showCloseButton={!sibuk}
        className="flex h-[min(92dvh,54rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {open && (
          <IsiTriase
            key={pasien?.id ?? "pilih"}
            awal={pasien}
            kandidat={kandidat}
            now={now}
            konfirmasi={konfirmasi}
            setKonfirmasi={setKonfirmasi}
            onDirty={setDirty}
            onSibuk={setSibuk}
            onTutup={() => { setDirty(false); setKonfirmasi(false); setSibuk(false); onClose(); }}
            onTersimpan={onTersimpan}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function IsiTriase({
  awal, kandidat, now, konfirmasi, setKonfirmasi, onDirty, onSibuk, onTutup, onTersimpan,
}: {
  awal: IgdItem | null;
  kandidat: readonly IgdItem[];
  now: number;
  konfirmasi: boolean;
  setKonfirmasi: (v: boolean) => void;
  onDirty: (v: boolean) => void;
  onSibuk: (v: boolean) => void;
  onTutup: () => void;
  onTersimpan: (it: IgdItem, dto: TriaseDTO) => void;
}) {
  const uid = useId();
  const namaSaya = useSessionOptional()?.session?.namaTampil ?? "";
  const [pilihId, setPilihId] = useState(awal?.id ?? "");
  const [pasien, setPasien] = useState<IgdItem | null>(awal);
  const [form, setForm] = useState<FormTriase>(() => formKosong(awal?.keluhan ?? "", namaSaya));
  const [dasar, setDasar] = useState<string>(() => JSON.stringify(form));
  const [memuat, setMemuat] = useState(!!awal?.triase);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [perawat, setPerawat] = useState<string[]>([]);
  const [dicoba, setDicoba] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  const lanjutRef = useRef<HTMLButtonElement>(null);
  // Nama akun dibaca lewat ref agar sesi yang termuat belakangan tidak memicu muat ulang (menimpa isian).
  const namaRef = useRef(namaSaya);
  useEffect(() => { namaRef.current = namaSaya; }, [namaSaya]);
  const formId = `${uid}-form`;

  const set: SetForm = useCallback((k, v) => setForm((f) => ({ ...f, [k]: v })), []);

  // Galat tampil sesudah percobaan simpan pertama, lalu mengikuti isian (hilang saat diperbaiki).
  const galat = useMemo<Partial<Record<Kunci, string>>>(() => (dicoba ? cekGalat(form) : {}), [dicoba, form]);

  const dirty = pasien !== null && JSON.stringify(form) !== dasar;
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => { onSibuk(menyimpan); }, [menyimpan, onSibuk]);
  useEffect(() => { if (konfirmasi) lanjutRef.current?.focus(); }, [konfirmasi]);
  // Fokus awal ke isian pertama begitu form tampil (sesudah pasien dipilih / pengkajian lama termuat).
  useEffect(() => {
    if (!pasien || memuat) return;
    document.querySelector<HTMLElement>(`#${idIsian("caraMasuk")} [role=radio]`)?.focus({ preventScroll: true });
  }, [pasien, memuat]);

  // Muat pengkajian terakhir (triase ulang) + daftar perawat ruangan, sekali per pasien.
  useEffect(() => {
    if (!pasien) return;
    const ac = new AbortController();
    listPetugasKunjungan(pasien.id, "Perawat", ac.signal)
      .then((rows) => { if (!ac.signal.aborted) setPerawat(rows.map((r) => r.namaTampil)); })
      .catch(() => { /* daftar kosong → cukup akun login */ });
    if (pasien.triase) {
      getTriase(pasien.id, ac.signal)
        .then((dto) => {
          if (ac.signal.aborted) return;
          if (dto) {
            const f = formDariDto(dto, namaRef.current);
            setForm(f);
            setDasar(JSON.stringify(f));
          }
          setGalatMuat(null);
        })
        .catch((e) => {
          if (ac.signal.aborted) return;
          setGalatMuat(e instanceof ApiError ? e.message : "Pengkajian sebelumnya gagal dimuat");
        })
        .finally(() => { if (!ac.signal.aborted) setMemuat(false); });
    }
    return () => ac.abort();
  }, [pasien]);

  const perawatOpsi = useMemo(() => {
    const s = new Set(perawat);
    if (namaSaya) s.add(namaSaya);
    if (form.perawatTriase) s.add(form.perawatTriase);
    return [...s].sort((a, b) => a.localeCompare(b, "id"));
  }, [perawat, namaSaya, form.perawatTriase]);

  function mulai() {
    const it = kandidat.find((k) => k.id === pilihId);
    if (!it) return;
    const f = formKosong(it.keluhan, namaSaya);
    setPasien(it);
    setForm(f);
    setDasar(JSON.stringify(f));
    setMemuat(!!it.triase);
  }

  function lompat(b: Bagian) {
    const el = document.getElementById(`bagian-${b}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function fokusIsian(k: Kunci) {
    const el = document.getElementById(idIsian(k));
    if (!el) return;
    const target = el.getAttribute("role") === "radiogroup"
      ? el.querySelector<HTMLElement>("[role=radio][data-state=checked], [role=radio]")
      : el;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    target?.focus({ preventScroll: true });
  }

  async function simpan(e?: React.FormEvent) {
    e?.preventDefault();
    if (!pasien || menyimpan || memuat) return;
    setDicoba(true);
    const g = cekGalat(form);
    const pertama = [...WAJIB.map((w) => w.k), "waktuTriase" as Kunci].find((k) => g[k]);
    if (pertama) { fokusIsian(pertama); return; }
    setMenyimpan(true);
    setGalatSimpan(null);
    try {
      const dto = await saveTriase(pasien.id, keInput(form));
      toast.success("Triase tersimpan", `${pasien.nama} · ${dto.triageLevel} ${TRIASE_CFG[dto.triageLevel].warna}`);
      onTersimpan(pasien, dto);
      onTutup();
    } catch (err) {
      const pesan = err instanceof ApiError ? err.message : "Triase gagal disimpan";
      setGalatSimpan(pesan);
      toast.error("Triase gagal disimpan", pesan);
    } finally {
      setMenyimpan(false);
    }
  }

  const kritis = kondisiKritis(form);
  const terisi = WAJIB.filter((w) => !isiKosong(form, w.k)).length;
  const lengkap = (b: Bagian) => bagianLengkap(form, b);
  const kunci = memuat || menyimpan;
  const seksi = { f: form, set, galat, disabled: kunci };

  return (
    <>
      {/* ── Kepala ── */}
      <div className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 pr-11">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
          <Siren className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-sm font-semibold">{pasien?.triase ? "Triase ulang" : "Triase IGD"}</DialogTitle>
          <DialogDescription className="truncate text-[11px] text-slate-500 tabular-nums">
            {pasien
              ? <>{pasien.nama} · {pasien.noRM} · {pasien.gender} · {pasien.umur === null ? "umur —" : `${pasien.umur} th`} · {PENJAMIN_LABEL[pasien.penjamin] ?? pasien.penjamin}</>
              : "Pilih pasien IGD terdaftar untuk memulai pengkajian"}
          </DialogDescription>
        </div>
        {pasien && (
          <div className="flex shrink-0 items-center gap-2">
            {!awal && !kunci && (
              <Button variant="ghost" size="xs" onClick={() => { setPasien(null); setDicoba(false); }}>
                <ChevronLeft aria-hidden="true" /> Ganti pasien
              </Button>
            )}
            {form.triageLevel ? <TriaseLencana triase={form.triageLevel} /> : <TriaseLencana triase={null} ringkas />}
          </div>
        )}
      </div>

      {!pasien ? (
        <>
          <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            <PilihPasienTriase kandidat={kandidat} value={pilihId} onChange={setPilihId} now={now} />
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-4 py-2.5">
            <Button variant="outline" size="xs" onClick={onTutup}>Batal</Button>
            <Button size="xs" onClick={mulai} disabled={!pilihId}>Mulai triase</Button>
          </div>
        </>
      ) : (
        <>
          <div className="@container flex min-h-0 flex-1 flex-col @4xl:flex-row">
            {/* Navigasi bagian */}
            <nav aria-label="Bagian triase" className="shrink-0 border-b border-slate-100 px-3 py-2 @4xl:w-52 @4xl:border-r @4xl:border-b-0 @4xl:py-4">
              <ol className="flex gap-1 overflow-x-auto @4xl:flex-col">
                {BAGIAN.map((b, i) => {
                  const ok = lengkap(b.id);
                  return (
                    <li key={b.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => lompat(b.id)}
                        className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-xs text-slate-700 transition-colors outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span aria-hidden="true" className={cn("flex size-4 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums", ok ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500")}>
                          {ok ? <CircleCheck className="size-3" /> : i + 1}
                        </span>
                        <span className="whitespace-nowrap">{b.label}</span>
                        <span className="sr-only">{ok ? " — lengkap" : " — belum lengkap"}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-3 hidden @4xl:block">
                <p className="text-[11px] text-slate-500 tabular-nums">{terisi} dari {WAJIB.length} isian wajib</p>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div className="h-full rounded-full bg-sky-600 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(terisi / WAJIB.length) * 100}%` }} />
                </div>
              </div>
            </nav>

            {/* Isi bergulir */}
            <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {kritis && (
                <div className="sticky top-0 z-10 bg-white/95 px-4 pt-3 backdrop-blur-sm">
                  <Alert role="alert" className="rounded-lg border-0 bg-rose-50 p-2.5 text-rose-900 [&>svg]:size-4 [&>svg]:text-rose-600">
                    <AlertTriangle aria-hidden="true" />
                    <AlertTitle className="text-xs font-semibold">Kondisi mengancam jiwa terdeteksi</AlertTitle>
                    <AlertDescription className="text-[11px] text-rose-800">Aktifkan tim resusitasi. Saran level: P1 · Merah.</AlertDescription>
                  </Alert>
                </div>
              )}
              {galatMuat && (
                <p role="alert" className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  {galatMuat} — isian dimulai kosong.
                </p>
              )}
              {memuat ? (
                <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Memuat pengkajian sebelumnya">
                  {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
                </div>
              ) : (
                <form
                  id={formId}
                  noValidate
                  onSubmit={simpan}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) { e.preventDefault(); void simpan(); } }}
                  aria-label={`Triase ${pasien.nama}`}
                  className="flex flex-col gap-6 p-4"
                >
                  <SeksiKedatangan {...seksi} lengkap={lengkap("kedatangan")} />
                  <SeksiKeluhan {...seksi} lengkap={lengkap("keluhan")} />
                  <SeksiSurvey {...seksi} lengkap={lengkap("survey")} />
                  <KeputusanTriase {...seksi} perawatOpsi={perawatOpsi} lengkap={lengkap("keputusan")} />
                </form>
              )}
            </div>
          </div>

          {/* ── Kaki lengket ── */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-white px-4 py-2.5">
            {konfirmasi ? (
              <>
                <p id={`${uid}-konf`} role="status" className="min-w-0 flex-1 basis-56 text-[11px] font-medium text-amber-900">
                  Isian triase belum disimpan dan akan hilang bila dialog ditutup.
                </p>
                <Button variant="ghost" size="xs" onClick={onTutup} aria-describedby={`${uid}-konf`} className="text-rose-700 hover:bg-rose-50 hover:text-rose-800">
                  Buang isian
                </Button>
                <Button ref={lanjutRef} variant="outline" size="xs" onClick={() => setKonfirmasi(false)} aria-describedby={`${uid}-konf`}>
                  Lanjut mengisi
                </Button>
              </>
            ) : (
              <>
                <p className="min-w-0 flex-1 basis-56 text-[11px] text-slate-500" role="status">
                  {galatSimpan
                    ? <span className="font-medium text-rose-700">{galatSimpan}</span>
                    : terisi === WAJIB.length
                      ? <span className="font-medium text-emerald-700">Isian wajib lengkap — siap disimpan</span>
                      : <>{WAJIB.length - terisi} isian wajib belum diisi<span className="hidden sm:inline"> · Ctrl+Enter untuk simpan</span></>}
                </p>
                <Button variant="outline" size="xs" onClick={() => (dirty ? setKonfirmasi(true) : onTutup())} disabled={menyimpan}>Batal</Button>
                <Button type="submit" form={formId} size="xs" aria-disabled={kunci} className="aria-disabled:opacity-70">
                  {menyimpan ? <Spinner /> : <Save aria-hidden="true" />}
                  {menyimpan ? "Menyimpan…" : form.triageLevel ? `Simpan triase · ${form.triageLevel}` : "Simpan triase"}
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
