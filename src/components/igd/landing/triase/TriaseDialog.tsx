"use client";

// Dialog Triase IGD (shadcn Dialog). Dibuka dari kartu pasien (pasien terpilih) atau dari kepala
// halaman (langkah "Siapa yang ditriase?" dulu). Subjek:
//   pasien IGD terdaftar → rekam medis kunjungan (POST /kunjungan/:id/triase, append + sinkron level)
//   pasien RS / pasien baru (nama saja) → triase PRA-PENDAFTARAN (POST /triase); loket menautkannya
//   di Daftar Kunjungan → Detail IGD, lalu level triase ikut ke kunjungan.
// Triase ulang memuat pengkajian terakhir sebagai titik awal; waktu & perawat diganti yang sekarang.
//
// Tata letak: kepala (pasien + level terpilih) · stepper horizontal (bagian aktif mengikuti gulir,
// centang saat lengkap, progres isian wajib) · isi bergulir · kaki lengket (status + simpan).
// Validasi saat simpan: galat tampil per isian & fokus pindah ke isian kosong pertama (tombol Simpan
// tidak dinonaktifkan untuk validasi). Isian belum disimpan → tutup dialog meminta konfirmasi di kaki
// (Escape, klik luar, tombol tutup, Batal), tanpa memindahkan tombol di bawah penunjuk.
// Ctrl/⌘+Enter = simpan. Komponen shadcn: Dialog · Alert · Button · Spinner · Skeleton.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, Info, Save, Siren } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { useSessionOptional } from "@/contexts/SessionContext";
import { ApiError } from "@/lib/api/client";
import { getTriase, saveTriase, saveTriasePra, type TriaseDTO } from "@/lib/api/triase";
import { listPetugasKunjungan } from "@/lib/api/penugasanRuangan";
import { listTriaseProtocols } from "@/lib/api/triaseProtocol";
import type { TriaseRecordDTO } from "@/lib/schemas/triaseProtocol";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { TRIASE_CFG, type IgdItem } from "../igdLanding";
import { TriaseLencana } from "../igdUi";
import { PilihPasienTriase } from "./PilihPasienTriase";
import { NAMA_MIN, ketSubjek, namaSubjek, type SubjekTriase } from "./subjekTriase";
import { SeksiKedatangan, SeksiKeluhan, SeksiSurvey } from "./SeksiTriase";
import { KeputusanTriase } from "./KeputusanTriase";
import { StepperTriase } from "./StepperTriase";
import { KriteriaTriase } from "./KriteriaTriase";
import { levelTerberat, pakaiProtokol, type IsianKriteria } from "./protokolTriase";
import {
  BAGIAN, WAJIB, bagianLengkap, cekGalat, formDariDto, formKosong, idIsian, isiKosong, keInput, kondisiKritis,
  type Bagian, type FormTriase, type Kunci, type SetForm,
} from "./triaseForm";

const gulirKe = (el: HTMLElement | null, block: ScrollLogicalPosition) =>
  el?.scrollIntoView({ block, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

export function TriaseDialog({
  open, pasien, kandidat, now, onClose, onTersimpan,
}: {
  open: boolean;
  /** Pasien terpilih (dari kartu). null = pilih dulu dari kandidat. */
  pasien: IgdItem | null;
  kandidat: readonly IgdItem[];
  now: number;
  onClose: () => void;
  onTersimpan: (s: SubjekTriase, dto: TriaseDTO) => void;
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
  onTersimpan: (s: SubjekTriase, dto: TriaseDTO) => void;
}) {
  const uid = useId();
  const namaSaya = useSessionOptional()?.session?.namaTampil ?? "";
  const [calon, setCalon] = useState<SubjekTriase | null>(null);
  const [galatPilih, setGalatPilih] = useState<string | null>(null);
  const [subjek, setSubjek] = useState<SubjekTriase | null>(awal ? { jenis: "kunjungan", item: awal } : null);
  const item = subjek?.jenis === "kunjungan" ? subjek.item : null;
  const [form, setForm] = useState<FormTriase>(() => formKosong(awal?.keluhan ?? "", namaSaya));
  const [dasar, setDasar] = useState<FormTriase>(form);
  const [memuat, setMemuat] = useState(!!awal?.triase);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [perawat, setPerawat] = useState<string[]>([]);
  const [dicoba, setDicoba] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  const lanjutRef = useRef<HTMLButtonElement>(null);
  const isiRef = useRef<HTMLDivElement>(null);
  const gulirRaf = useRef(0);
  const [aktif, setAktif] = useState<Bagian>("kedatangan");
  // Protokol master Triase IGD (aktif) — sumber Tabel kriteria, sama dengan TriaseTab rekam medis.
  const [protokol, setProtokol] = useState<TriaseRecordDTO[] | null>(null);
  const [memuatProtokol, setMemuatProtokol] = useState(true);
  const [galatProtokol, setGalatProtokol] = useState<string | null>(null);
  const [ulangProtokol, setUlangProtokol] = useState(0);
  // Nama akun dibaca lewat ref agar sesi yang termuat belakangan tidak memicu muat ulang (menimpa isian).
  const namaRef = useRef(namaSaya);
  useEffect(() => { namaRef.current = namaSaya; }, [namaSaya]);
  const formId = `${uid}-form`;

  useEffect(() => {
    const ac = new AbortController();
    listTriaseProtocols(ac.signal)
      .then((items) => {
        if (ac.signal.aborted) return;
        setProtokol(items.filter((p) => p.status === "Aktif"));
        setGalatProtokol(null);
      })
      .catch((e) => { if (!ac.signal.aborted) setGalatProtokol(e instanceof ApiError ? e.message : "Periksa koneksi."); })
      .finally(() => { if (!ac.signal.aborted) setMemuatProtokol(false); });
    return () => ac.abort();
  }, [ulangProtokol]);

  const set: SetForm = useCallback((k, v) => setForm((f) => ({ ...f, [k]: v })), []);
  const ubahKriteria = (isian: IsianKriteria) => setForm((f) => ({ ...f, ...isian }));

  // Galat tampil sesudah percobaan simpan pertama, lalu mengikuti isian (hilang saat diperbaiki).
  const galat = useMemo<Partial<Record<Kunci, string>>>(() => (dicoba ? cekGalat(form) : {}), [dicoba, form]);

  // Protokol efektif: tersimpan (masih aktif) → itu; kosong → protokol bawaan; tersimpan tapi sudah
  // nonaktif → bawaan dengan centang dikosongkan. Diturunkan saat render agar form tidak jadi "berubah".
  const formEfektif = useMemo(() => pakaiProtokol(form, protokol), [form, protokol]);
  const sidikDasar = useMemo(() => JSON.stringify(pakaiProtokol(dasar, protokol)), [dasar, protokol]);

  const dirty = subjek !== null && JSON.stringify(formEfektif) !== sidikDasar;
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => { onSibuk(menyimpan); }, [menyimpan, onSibuk]);
  useEffect(() => { if (konfirmasi) lanjutRef.current?.focus(); }, [konfirmasi]);
  // Fokus awal ke isian pertama begitu form tampil (sesudah pasien dipilih / pengkajian lama termuat).
  useEffect(() => {
    if (!subjek || memuat) return;
    document.querySelector<HTMLElement>(`#${idIsian("caraMasuk")} [role=radio]`)?.focus({ preventScroll: true });
  }, [subjek, memuat]);

  // Muat pengkajian terakhir (triase ulang) + daftar perawat ruangan, sekali per pasien IGD.
  // Pra-pendaftaran belum punya ruangan → perawat = akun login (+ isian lama bila ada).
  useEffect(() => {
    const it = subjek?.jenis === "kunjungan" ? subjek.item : null;
    if (!it) return;
    const pasien = it;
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
            setDasar(f);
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
  }, [subjek]);

  const perawatOpsi = useMemo(() => {
    const s = new Set(perawat);
    if (namaSaya) s.add(namaSaya);
    if (form.perawatTriase) s.add(form.perawatTriase);
    return [...s].sort((a, b) => a.localeCompare(b, "id"));
  }, [perawat, namaSaya, form.perawatTriase]);

  function mulai() {
    if (!calon) { setGalatPilih("Pilih pasien, atau pilih “Triase dulu, daftar menyusul” dan isi nama."); return; }
    if (calon.jenis === "baru" && calon.nama.length < NAMA_MIN) {
      setGalatPilih(`Isi nama lengkap pasien (minimal ${NAMA_MIN} huruf).`);
      document.getElementById(`${uid}-nama`)?.focus();
      return;
    }
    setGalatPilih(null);
    const f = formKosong(calon.jenis === "kunjungan" ? calon.item.keluhan : "", namaSaya);
    setSubjek(calon);
    setForm(f);
    setDasar(f);
    setDicoba(false);
    setAktif("kedatangan");
    setMemuat(calon.jenis === "kunjungan" && !!calon.item.triase);
  }

  function lompat(b: Bagian) {
    setAktif(b);
    gulirKe(document.getElementById(`bagian-${b}`), "start");
  }

  // Bagian aktif = bagian terakhir yang kepalanya sudah melewati sepertiga atas isi (dibatasi rAF);
  // di dasar gulir → bagian terakhir.
  function ikutiGulir() {
    cancelAnimationFrame(gulirRaf.current);
    gulirRaf.current = requestAnimationFrame(() => {
      const root = isiRef.current;
      if (!root) return;
      const batas = root.getBoundingClientRect().top + root.clientHeight / 3;
      let kini: Bagian = BAGIAN[0].id;
      for (const b of BAGIAN) {
        const el = document.getElementById(`bagian-${b.id}`);
        if (el && el.getBoundingClientRect().top <= batas) kini = b.id;
      }
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) kini = BAGIAN[BAGIAN.length - 1].id;
      setAktif(kini);
    });
  }
  useEffect(() => () => cancelAnimationFrame(gulirRaf.current), []);

  function fokusIsian(k: Kunci) {
    const el = document.getElementById(idIsian(k));
    if (!el) return;
    const target = el.getAttribute("role") === "radiogroup"
      ? el.querySelector<HTMLElement>("[role=radio][data-state=checked], [role=radio]")
      : el;
    gulirKe(el, "center");
    target?.focus({ preventScroll: true });
  }

  async function simpan(e?: React.FormEvent) {
    e?.preventDefault();
    if (!subjek || menyimpan || memuat) return;
    setDicoba(true);
    const g = cekGalat(form);
    const pertama = [...WAJIB.map((w) => w.k), "waktuTriase" as Kunci].find((k) => g[k]);
    if (pertama) { fokusIsian(pertama); return; }
    setMenyimpan(true);
    setGalatSimpan(null);
    try {
      const isi = keInput(formEfektif);
      const dto = subjek.jenis === "kunjungan"
        ? await saveTriase(subjek.item.id, isi)
        : await saveTriasePra({
            ...isi,
            pasienId: subjek.jenis === "pasien" ? subjek.pasien.id : undefined,
            namaPasien: subjek.jenis === "baru" ? subjek.nama : undefined,
          });
      const level = `${dto.triageLevel} ${TRIASE_CFG[dto.triageLevel].warna}`;
      if (subjek.jenis === "kunjungan") toast.success("Triase tersimpan", `${subjek.item.nama} · ${level}`);
      else toast.success("Triase tersimpan", `${namaSubjek(subjek)} · ${level} — lanjutkan pendaftaran IGD di loket.`);
      onTersimpan(subjek, dto);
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
  const lengkap = (b: Bagian) => bagianLengkap(formEfektif, b);
  const kunci = memuat || menyimpan;
  const seksi = { f: form, set, galat, disabled: kunci };
  const protokolAktif = protokol?.find((p) => p.id === formEfektif.protocolId) ?? null;
  const terberat = levelTerberat(protokolAktif, formEfektif.selectedCriteria);

  return (
    <>
      {/* ── Kepala ── */}
      <div className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 pr-11">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
          <Siren className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-sm font-semibold">{item?.triase ? "Triase ulang" : "Triase IGD"}</DialogTitle>
          <DialogDescription className="truncate text-[11px] text-slate-500 tabular-nums">
            {subjek ? <>{namaSubjek(subjek)} · {ketSubjek(subjek)}</> : "Cari pasien, atau triase dulu dengan nama saja"}
          </DialogDescription>
        </div>
        {subjek && (
          <div className="flex shrink-0 items-center gap-2">
            {!awal && !kunci && (
              <Button variant="ghost" size="xs" onClick={() => { setSubjek(null); setCalon(null); setDicoba(false); setGalatSimpan(null); }}>
                <ChevronLeft aria-hidden="true" /> Ganti pasien
              </Button>
            )}
            {form.triageLevel ? <TriaseLencana triase={form.triageLevel} /> : <TriaseLencana triase={null} ringkas />}
          </div>
        )}
      </div>

      {!subjek ? (
        <>
          <div className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            <PilihPasienTriase
              kandidat={kandidat}
              now={now}
              onCalon={(c) => { setCalon(c); setGalatPilih(null); }}
              galat={galatPilih}
              idNama={`${uid}-nama`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-white px-4 py-2.5">
            <p role="status" className="min-w-0 flex-1 basis-48 text-[11px] text-slate-500">
              {galatPilih && calon?.jenis !== "baru"
                ? <span className="font-medium text-rose-700">{galatPilih}</span>
                : calon ? <>Terpilih: <span className="font-medium text-slate-800">{namaSubjek(calon) || "pasien baru"}</span></> : "Belum ada pasien terpilih"}
            </p>
            <Button variant="outline" size="xs" onClick={onTutup}>Batal</Button>
            <Button size="xs" onClick={mulai}>Mulai triase</Button>
          </div>
        </>
      ) : (
        <>
          <StepperTriase aktif={aktif} lengkap={lengkap} terisi={terisi} total={WAJIB.length} onLompat={lompat} />
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Isi bergulir */}
            <div
              ref={isiRef}
              onScroll={ikutiGulir}
              className={cn("@container relative min-h-0 flex-1 scroll-pb-16 overflow-y-auto overscroll-contain", kritis && "scroll-pt-20")}
            >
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
                  aria-label={`Triase ${namaSubjek(subjek)}`}
                  className="flex flex-col gap-6 p-4"
                >
                  {subjek.jenis !== "kunjungan" && (
                    <p className="flex items-start gap-2 rounded-lg bg-sky-50 px-3 py-2 text-[11px] text-sky-900">
                      <Info aria-hidden="true" className="mt-px size-3.5 shrink-0 text-sky-700" />
                      <span>
                        Pasien belum terdaftar di IGD — triase disimpan dulu tanpa kunjungan. Sesudah itu daftarkan di loket:
                        triase ini dipilih di <span className="font-medium">Daftar Kunjungan → Detail IGD</span> agar tersambung ke rekam medis.
                      </span>
                    </p>
                  )}
                  <SeksiKedatangan {...seksi} lengkap={lengkap("kedatangan")} />
                  <SeksiKeluhan {...seksi} lengkap={lengkap("keluhan")} />
                  <SeksiSurvey {...seksi} lengkap={lengkap("survey")} />
                  <KriteriaTriase
                    f={formEfektif}
                    onUbah={ubahKriteria}
                    disabled={kunci}
                    lengkap={lengkap("kriteria")}
                    protokol={protokol}
                    memuat={memuatProtokol}
                    galat={galatProtokol}
                    onUlang={() => { setMemuatProtokol(true); setUlangProtokol((n) => n + 1); }}
                  />
                  <KeputusanTriase {...seksi} perawatOpsi={perawatOpsi} lengkap={lengkap("keputusan")} terberat={terberat} />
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
