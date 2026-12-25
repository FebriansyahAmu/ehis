"use client";

// Dialog "Ubah data pasien" (shadcn Dialog) — PATCH /patients/:id (completePatient) dengan
// expectedVersion. Data dimuat SEGAR dari GET /patients/:id setiap dialog dibuka (versi terbaru,
// nilai mentah golongan darah / status / alamat). Isi dibagi 4 tab: Identitas · Data sosial ·
// Alamat · Kontak — Data sosial & Alamat memakai ulang langkah form Pasien Baru (radio terlihat,
// wilayah master Kemendagri, tanggal lahir diketik).
// • Galat tampil sesudah menekan Simpan; tab berisi galat ditandai, fokus pindah ke isian pertama.
// • Hanya isian berubah yang dikirim. Tanpa perubahan → Simpan nonaktif (alasan di status).
// Kontak darurat & alergi tampil hanya-baca (API PATCH belum menerimanya).

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Lock, Mars, RotateCcw, TriangleAlert, Venus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { LangkahSosial } from "@/components/registration/pasien-baru/LangkahIdentitas";
import { LangkahAlamat } from "@/components/registration/pasien-baru/LangkahAlamatKontak";
import {
  Bagian, InputTanggalLahir, MEDAN_INPUT, Medan, PilihanRadio, SENTUH, type Ch,
} from "@/components/registration/pasien-baru/pasienBaruShared";
import type { FormState, Medan as NamaMedan } from "@/components/registration/pasien-baru/pasienBaruTypes";
import { completePatient, getPatient, type PatientDTO } from "@/lib/api/patients";
import { ApiError } from "@/lib/api/client";
import { useCatatDraf } from "@/hooks/useCatatDraf";
import { kabarkanIsianDitahan } from "@/lib/draf/kabarkanDraf";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { Catatan } from "../../kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { IsianIdentitasAnonim } from "./IsianIdentitasAnonim";
import {
  DRAF_UBAH, MEDAN_TAB, dtoKeForm, galatPertama, keInput, medanBerubah, pasangPerubahan, tabDariMedan, validasiUbah,
  type DrafUbah, type TabUbah,
} from "./ubahDataApi";

const TAB: readonly { v: TabUbah; label: string }[] = [
  { v: "identitas", label: "Identitas" },
  { v: "sosial", label: "Data sosial" },
  { v: "alamat", label: "Alamat" },
  { v: "kontak", label: "Kontak" },
];

const GENDER = [
  { value: "L", label: "Laki-laki", ikon: Mars },
  { value: "P", label: "Perempuan", ikon: Venus },
] as const;

const TRIGGER = cn(
  "h-8 flex-none gap-1.5 rounded-md px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  "data-[state=active]:text-emerald-800 after:border-b-2 after:border-emerald-600 after:bg-transparent",
  "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
);

const JUDUL_BUANG = "Buang perubahan data pasien?";

type Lanjutan = { pada: number; dataBaru: boolean };

type Muat = { status: "memuat" } | { status: "galat"; pesan: string } | { status: "siap"; dto: PatientDTO; awal: FormState };

/** Fokus ke isian; pembungkus (fieldset/grup wilayah) → kontrol pertama di dalamnya. */
function fokus(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const t = el.matches("input, textarea, button, [tabindex]") ? el : el.querySelector<HTMLElement>("input, textarea, button");
  t?.focus();
}

function Isi({
  patientId, lengkapi, sibuk, onSibuk, onTahan, onTutup, onTersimpan,
}: {
  patientId: string;
  lengkapi: boolean;
  sibuk: boolean;
  onSibuk: (sibuk: boolean) => void;
  onTahan: () => void;
  onTutup: () => void;
  onTersimpan: (dto: PatientDTO) => void;
}) {
  const b = useId();
  const [muatKe, setMuatKe] = useState(0);
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [form, setForm] = useState<FormState | null>(null);
  const [tab, setTab] = useState<TabUbah>("identitas");
  const [coba, setCoba] = useState(false);
  const [lanjutan, setLanjutan] = useState<Lanjutan | null>(null);
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [konflik, setKonflik] = useState(false);
  const fokusSetelah = useRef<string | null>(null);

  // Muat segar setiap dialog dibuka / Muat ulang. setState hanya di callback async.
  useEffect(() => {
    const ac = new AbortController();
    getPatient(patientId, ac.signal)
      .then((dto) => {
        const awal = dtoKeForm(dto);
        const draf = DRAF_UBAH.baca(patientId);
        const terisi = draf ? pasangPerubahan(draf.isi, awal) : awal;
        setMuat({ status: "siap", dto, awal });
        setForm(terisi);
        setLanjutan(draf && { pada: draf.pada, dataBaru: draf.isi.versi !== dto.version });
        setCoba(lengkapi);
        if (draf) setTab(draf.isi.tab);
        const kosong = lengkapi ? galatPertama(validasiUbah(awal, terisi)) : null;
        if (kosong) {
          setTab(tabDariMedan(kosong) ?? "identitas");
          fokusSetelah.current = `${b}-${kosong}`;
        }
        setKonflik(false);
        setGalatKirim(null);
      })
      .catch((e) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setMuat({ status: "galat", pesan: pesanGalat(e) });
      });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, muatKe]);

  const berubah = muat.status === "siap" && form ? medanBerubah(muat.awal, form) : [];
  const kotor = berubah.length > 0;
  const draf = useMemo<DrafUbah | null>(
    () => (muat.status === "siap" && form ? { awal: muat.awal, form, tab, versi: muat.dto.version } : null),
    [muat, form, tab],
  );
  useCatatDraf(DRAF_UBAH, patientId, draf, kotor ? "berubah" : "tetap");

  useEffect(() => {
    const t = fokusSetelah.current;
    if (!t) return;
    fokusSetelah.current = null;
    requestAnimationFrame(() => fokus(t));
  });

  if (muat.status !== "siap" || !form) {
    return (
      <div className="flex flex-col gap-3 px-5 py-4">
        {muat.status === "galat" ? (
          <GalatSederhana judul="Data pasien gagal dimuat" pesan={muat.pesan} onUlang={() => { setMuat({ status: "memuat" }); setMuatKe((n) => n + 1); }} />
        ) : (
          <div aria-busy="true" aria-label="Memuat data pasien" className="flex flex-col gap-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        )}
      </div>
    );
  }

  const { dto, awal } = muat;
  const galatSemua = coba ? validasiUbah(awal, form) : {};
  const galat = (m: NamaMedan) => galatSemua[m];
  const idm = (m: NamaMedan) => `${b}-${m}`;
  const ch: Ch = (m, v) => setForm((f) => f && { ...f, [m]: v });
  const jumlahGalat = (t: TabUbah) => MEDAN_TAB[t].filter((m) => galatSemua[m]).length;
  const anon = form.identitas === "Anonim";

  async function simpan() {
    if (sibuk || !form || berubah.length === 0) return;
    setGalatKirim(null);
    const e = validasiUbah(awal, form);
    const pertama = galatPertama(e);
    if (pertama) {
      setCoba(true);
      const t = tabDariMedan(pertama);
      if (t) setTab(t);
      fokusSetelah.current = idm(pertama);
      return;
    }
    onSibuk(true);
    try {
      const hasil = await completePatient(patientId, keInput(awal, form, dto.version));
      const dikenali = dto.isAnonim && !hasil.isAnonim;
      toast.success("Data pasien diperbarui", dikenali ? `${hasil.nama} tidak lagi ditandai tak dikenal` : hasil.nama);
      DRAF_UBAH.buang(patientId);
      onTersimpan(hasil);
      onTutup();
    } catch (err) {
      if (err instanceof ApiError && err.code === "CONFLICT_VERSION") setKonflik(true);
      else if (err instanceof ApiError) {
        const fe = err.fieldErrors();
        setGalatKirim(fe.length ? `${err.message}: ${fe.map((f) => f.message).join(", ")}` : err.message);
      } else setGalatKirim("Gagal menyimpan — periksa koneksi lalu coba lagi.");
    } finally {
      onSibuk(false);
    }
  }

  function mulaiUlang() {
    DRAF_UBAH.buang(patientId);
    setForm(awal);
    setLanjutan(null);
  }

  function buang() {
    DRAF_UBAH.buang(patientId);
    onTutup();
  }

  return (
    <>
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 pt-5 pb-3">
        <DialogHeader className="min-w-0 flex-1 gap-1 text-left">
          <DialogTitle className="text-base">Ubah data pasien</DialogTitle>
          <DialogDescription className="text-xs">
            {dto.nama} · <span className="tabular-nums">{dto.noRm}</span>
          </DialogDescription>
        </DialogHeader>
        <Button type="button" variant="ghost" size="icon-xs" onClick={onTahan} disabled={sibuk} aria-label="Tutup" className="shrink-0">
          <X aria-hidden="true" />
        </Button>
      </div>

      <form
        noValidate
        onSubmit={(e) => { e.preventDefault(); void simpan(); }}
        className="flex min-h-0 flex-1 flex-col"
        aria-label="Ubah data pasien"
      >
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabUbah)} className="min-h-0 flex-1 gap-0">
          <div className="overflow-x-auto border-b border-slate-100 px-5 [scrollbar-width:none]">
            <TabsList variant="line" aria-label="Bagian data pasien" className="h-auto w-max gap-1 p-0 py-1.5">
              {TAB.map((t) => {
                const n = jumlahGalat(t.v);
                const ubah = MEDAN_TAB[t.v].some((m) => berubah.includes(m));
                return (
                  <TabsTrigger key={t.v} value={t.v} className={TRIGGER}>
                    {t.label}
                    {n > 0 ? (
                      <span className="rounded-full bg-rose-100 px-1.5 text-[10px] font-semibold text-rose-800 tabular-nums">
                        {n}<span className="sr-only"> isian perlu diperbaiki</span>
                      </span>
                    ) : ubah ? (
                      <>
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
                        <span className="sr-only"> (diubah)</span>
                      </>
                    ) : null}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          <div className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/70 px-5 py-4">
            {lanjutan && kotor && (
              <LanjutanDraf pada={lanjutan.pada} judulBuang={JUDUL_BUANG} isian={[DRAF_UBAH.nama]} onUlang={mulaiUlang} className="mb-3">
                {lanjutan.dataBaru && " Data pasien sudah berubah sejak itu. Perubahan Anda dipasang di atas data terbaru, periksa lagi sebelum menyimpan."}
              </LanjutanDraf>
            )}
            {konflik && (
              <Catatan
                nada="rose"
                ikon={TriangleAlert}
                peran="alert"
                className="mb-3"
                judul="Data diubah petugas lain"
                aksi={
                  <Button type="button" variant="outline" size="xs" onClick={() => { setMuat({ status: "memuat" }); setMuatKe((n) => n + 1); }} className={cn(SENTUH, "shrink-0 bg-white")}>
                    <RotateCcw aria-hidden="true" />
                    Muat ulang
                  </Button>
                }
              >
                Muat ulang untuk mengambil data terbaru. Perubahan Anda tetap dipertahankan.
              </Catatan>
            )}
            {galatKirim && (
              <Catatan nada="rose" ikon={TriangleAlert} peran="alert" className="mb-3" judul="Gagal menyimpan">{galatKirim}</Catatan>
            )}

            <TabsContent value="identitas" className="flex flex-col gap-3">
              {anon && <IsianIdentitasAnonim id={idm("nik")} form={form} ch={ch} galat={galat("nik")} />}
              <Bagian judul="Nama">
                <div className="grid gap-3 @lg:grid-cols-[7rem_minmax(0,1fr)_7rem]">
                  <Medan id={idm("gelarDepan")} label="Gelar depan">
                    {(desc) => <Input id={idm("gelarDepan")} value={form.gelarDepan} onChange={(e) => ch("gelarDepan", e.target.value)} maxLength={40} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />}
                  </Medan>
                  <Medan id={idm("namaLengkap")} label="Nama lengkap" wajib galat={galat("namaLengkap")} hint="Sesuai KTP — disimpan huruf kapital">
                    {(desc, salah) => <Input id={idm("namaLengkap")} value={form.namaLengkap} onChange={(e) => ch("namaLengkap", e.target.value)} maxLength={160} autoComplete="off" aria-invalid={salah} aria-describedby={desc} className={cn(MEDAN_INPUT, "uppercase")} />}
                  </Medan>
                  <Medan id={idm("gelarBelakang")} label="Gelar belakang">
                    {(desc) => <Input id={idm("gelarBelakang")} value={form.gelarBelakang} onChange={(e) => ch("gelarBelakang", e.target.value)} maxLength={60} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />}
                  </Medan>
                </div>
                {!anon && (
                  <Medan id={idm("namaIbu")} label="Nama ibu kandung" hint="Pembeda bila ada nama pasien yang sama" className="@lg:max-w-sm">
                    {(desc) => <Input id={idm("namaIbu")} value={form.namaIbu} onChange={(e) => ch("namaIbu", e.target.value)} maxLength={160} autoComplete="off" aria-describedby={desc} className={cn(MEDAN_INPUT, "uppercase")} />}
                  </Medan>
                )}
              </Bagian>
              <Bagian judul="Kelahiran & jenis kelamin">
                <div className="grid gap-3 @lg:grid-cols-2">
                  <Medan id={idm("tempatLahir")} label="Tempat lahir" wajib={!anon} galat={galat("tempatLahir")}>
                    {(desc, salah) => <Input id={idm("tempatLahir")} value={form.tempatLahir} onChange={(e) => ch("tempatLahir", e.target.value)} maxLength={120} autoComplete="off" aria-invalid={salah} aria-describedby={desc} className={MEDAN_INPUT} />}
                  </Medan>
                  <InputTanggalLahir id={idm("tanggalLahir")} value={form.tanggalLahir} onChange={(v) => ch("tanggalLahir", v)} galat={galat("tanggalLahir")} />
                </div>
                <PilihanRadio id={idm("gender")} label="Jenis kelamin" opsi={GENDER} value={form.gender} onChange={(v) => ch("gender", v)} varian="ikon" wajib galat={galat("gender")} />
              </Bagian>
              {!anon && (
                <p className="flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
                  <Lock aria-hidden="true" className="size-3" />
                  NIK <span className="tabular-nums">{dto.nikMasked ?? "—"}</span> tidak dapat diubah di sini.
                </p>
              )}
            </TabsContent>

            <TabsContent value="sosial">
              <LangkahSosial d={form} ch={ch} galat={galat} idm={idm} />
            </TabsContent>

            <TabsContent value="alamat">
              <LangkahAlamat d={form} ch={ch} galat={galat} idm={idm} />
            </TabsContent>

            <TabsContent value="kontak" className="flex flex-col gap-3">
              <Bagian judul="Kontak pasien">
                <div className="grid gap-3 @lg:grid-cols-2">
                  <Medan id={idm("noHp")} label="No. HP" wajib={!anon} galat={galat("noHp")} hint="Dipakai untuk SEP & pengingat kontrol">
                    {(desc, salah) => <Input id={idm("noHp")} type="tel" inputMode="tel" autoComplete="off" value={form.noHp} onChange={(e) => ch("noHp", e.target.value)} maxLength={20} aria-invalid={salah} aria-describedby={desc} className={cn(MEDAN_INPUT, "tabular-nums")} />}
                  </Medan>
                  <Medan id={idm("email")} label="Email" galat={galat("email")} hint="Opsional">
                    {(desc, salah) => <Input id={idm("email")} type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={form.email} onChange={(e) => ch("email", e.target.value)} maxLength={160} aria-invalid={salah} aria-describedby={desc} className={MEDAN_INPUT} />}
                  </Medan>
                </div>
              </Bagian>
              <Bagian judul="Kontak darurat & alergi" ket="Hanya-baca — belum bisa diubah dari dasbor">
                <dl className="grid gap-2 text-xs @lg:grid-cols-2">
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Kontak darurat</dt>
                    <dd className="text-slate-900">
                      {form.kontakDaruratNama ? `${form.kontakDaruratNama} · ${form.kontakDaruratHubungan} · ${form.kontakDaruratNoHp}` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Alergi saat pendaftaran</dt>
                    <dd className="text-slate-900">{form.alergi.length ? form.alergi.map((a) => a.nama).join(", ") : "Tidak ada"}</dd>
                  </div>
                </dl>
                <p className="text-[11px] text-muted-foreground">Alergi selanjutnya dicatat di asesmen rekam medis.</p>
              </Bagian>
            </TabsContent>
          </div>
        </Tabs>

        <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3 sm:justify-between">
          <p role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", kotor ? "bg-amber-500" : "bg-slate-300")} />
            <span className={kotor ? "font-medium text-amber-900" : "text-muted-foreground"}>
              {kotor ? `${berubah.length} isian diubah` : "Belum ada perubahan"}
            </span>
          </p>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="ghost" size="xs" onClick={kotor ? () => setTanyaBuang(true) : onTutup} disabled={sibuk} className={SENTUH}>
              Batal
            </Button>
            <Button type="submit" size="xs" disabled={sibuk || !kotor} className={SENTUH}>
              {sibuk ? <Spinner /> : <Check aria-hidden="true" />}
              {sibuk ? "Menyimpan…" : "Simpan perubahan"}
            </Button>
          </div>
        </DialogFooter>
      </form>
      {tanyaBuang && (
        <KonfirmasiBuang judul={JUDUL_BUANG} isian={[DRAF_UBAH.nama]} onBuang={buang} onBatal={() => setTanyaBuang(false)} />
      )}
    </>
  );
}

export function UbahDataDialog({
  open, onOpenChange, patientId, lengkapi = false, onTersimpan,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  patientId: string;
  lengkapi?: boolean;
  onTersimpan: (dto: PatientDTO) => void;
}) {
  const [sibuk, setSibuk] = useState(false);
  const tutup = () => onOpenChange(false);

  function tahan() {
    if (sibuk) return;
    if (DRAF_UBAH.baca(patientId)) kabarkanIsianDitahan();
    tutup();
  }

  return (
    <Dialog open={open} onOpenChange={(buka) => !buka && tahan()}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        <Isi
          patientId={patientId}
          lengkapi={lengkapi}
          sibuk={sibuk}
          onSibuk={setSibuk}
          onTahan={tahan}
          onTutup={tutup}
          onTersimpan={onTersimpan}
        />
      </DialogContent>
    </Dialog>
  );
}
