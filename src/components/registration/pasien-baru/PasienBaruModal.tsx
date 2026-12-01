"use client";

// Modal Pendaftaran Pasien Baru — Dialog shadcn, 4 langkah (Identitas · Data sosial · Alamat · Kontak).
// • Stepper <ol> dengan aria-current="step" + <progress>; langkah yang sudah dilewati bisa diklik
//   untuk kembali (isian tetap). Pindah langkah → fokus ke judul langkah (tabindex=-1).
// • Validasi per langkah saat Lanjut / Simpan → fokus ke isian salah pertama; galat hilang saat
//   isian diubah. Galat Zod server dipasang di isiannya dan berpindah ke langkahnya.
// • Klik di luar tidak menutup; Esc / tombol tutup saat isian berubah → konfirmasi buang perubahan;
//   selama menyimpan dialog terkunci. Isian tak memakai autofill peramban (yang mengisi = petugas).
// • Hasil: "Pasien terdaftar" (201) atau "Sudah terdaftar" (200 dedup NIK/paspor — RM lama dipakai),
//   No. RM + salin + Buka dasbor. Mode jembatan antrean (`onSuccess`) melewati layar hasil.
// API props TETAP (dipakai Beranda Registrasi, daftar Pasien, Antrean).
// Komponen shadcn: Dialog · Button · Spinner (+ Input/Textarea/Radix RadioGroup di langkah).

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleAlert, Save, Trash2, UserPlus, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Meter } from "@/components/bpjs/shared/vclaimUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { registerPatient, type RegisterResult } from "@/lib/api/patients";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { PatientMaster } from "@/lib/data";
import { LangkahAlamat, LangkahKontak } from "./LangkahAlamatKontak";
import { LangkahIdentitas, LangkahSosial } from "./LangkahIdentitas";
import { formToRegisterInput } from "./pasienBaruApi";
import { SENTUH, type Ch } from "./pasienBaruShared";
import {
  INITIAL_FORM,
  JUMLAH_LANGKAH,
  LANGKAH,
  MEDAN_LANGKAH,
  formatUmur,
  keTeksTanggal,
  langkahMedan,
  validateStep,
  type Errors,
  type FormState,
  type Medan,
} from "./pasienBaruTypes";

/** ANT4 — prefill dari antrean walk-in (NIK/nama dari kiosk) + penjamin. */
export interface PasienBaruPrefill {
  nik?: string;
  nama?: string;
  tglLahir?: string;
  noHp?: string;
  gender?: "L" | "P";
  penjamin?: PatientMaster["penjamin"];
}

function buildInitial(prefill?: PasienBaruPrefill): FormState {
  if (!prefill) return INITIAL_FORM;
  return {
    ...INITIAL_FORM,
    nik: (prefill.nik ?? "").replace(/\D/g, "").slice(0, 16),
    namaLengkap: (prefill.nama ?? "").toUpperCase(),
    tanggalLahir: /^\d{4}-\d{2}-\d{2}$/.test(prefill.tglLahir ?? "") ? (prefill.tglLahir as string) : "",
    noHp: prefill.noHp ?? "",
    gender: prefill.gender ?? "",
  };
}

/** Path galat Zod server (segmen pertama) → medan form. */
const MEDAN_SERVER: Record<string, Medan> = {
  nik: "nik",
  noKK: "noKK",
  noPaspor: "noPaspor",
  nama: "namaLengkap",
  gelarDepan: "gelarDepan",
  gelarBelakang: "gelarBelakang",
  namaIbu: "namaIbu",
  gender: "gender",
  tempatLahir: "tempatLahir",
  tanggalLahir: "tanggalLahir",
  kewarganegaraan: "kewarganegaraan",
  statusPerkawinan: "statusPerkawinan",
  agama: "agama",
  noHp: "noHp",
  email: "email",
  alamatKtp: "alamat",
  alamatDomisili: "alamatDomisili",
  kontakDarurat: "kontakDaruratNoHp",
};

const inisial = (nama: string) =>
  nama
    .replace(/^(TN|NY)\.\s*/i, "")
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0])
    .join("")
    .toUpperCase();

export function PasienBaruModal({
  open,
  onClose,
  prefill,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  prefill?: PasienBaruPrefill;
  /** ANT4 — bila diberikan: skip layar sukses, teruskan noRM ke pemanggil (bridge). */
  onSuccess?: (noRM: string) => void;
}) {
  const id = useId();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [awal, setAwal] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [hasil, setHasil] = useState<RegisterResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const [bukaLalu, setBukaLalu] = useState(false);
  const judulRef = useRef<HTMLHeadingElement>(null);
  const pindahLangkah = useRef(false);
  const submitAbort = useRef<AbortController | null>(null);

  // Reset/seed form setiap kali dialog DIBUKA (transisi open false → true).
  if (open !== bukaLalu) {
    setBukaLalu(open);
    if (open) {
      const mulai = buildInitial(prefill);
      setStep(1);
      setForm(mulai);
      setAwal(mulai);
      setErrors({});
      setHasil(null);
      setSubmitError(null);
      setTanyaBuang(false);
    }
  }

  useEffect(() => () => submitAbort.current?.abort(), []);

  // Pindah langkah → fokus ke judul langkah (bukan saat dialog pertama dibuka).
  useEffect(() => {
    if (!pindahLangkah.current) return;
    pindahLangkah.current = false;
    judulRef.current?.focus();
  }, [step]);

  const idm = (m: Medan) => `${id}-${m}`;
  const galat = (m: Medan) => errors[m];
  const kotor = !hasil && JSON.stringify(form) !== JSON.stringify(awal);

  const ch: Ch = (field, value) => {
    setForm((p) => ({ ...p, [field]: value }) as FormState);
    setErrors((p) => {
      if (!p[field] && !(field === "kota" && p.provinsi) && !(field === "provinsi" && p.kota)) return p;
      const n = { ...p };
      delete n[field];
      if (field === "provinsi" || field === "kota") {
        delete n.provinsi;
        delete n.kota;
      }
      return n;
    });
    if (submitError) setSubmitError(null);
  };

  const keLangkah = (n: number) => {
    pindahLangkah.current = true;
    setStep(n);
  };

  function fokusSalah(langkah: number, e: Errors) {
    const pertama = MEDAN_LANGKAH[langkah].find((m) => e[m]);
    if (!pertama) return;
    requestAnimationFrame(() => {
      const target = pertama === "kota" ? idm("provinsi") : idm(pertama);
      const el = document.getElementById(target);
      const radio = el?.tagName === "FIELDSET" ? (el.querySelector<HTMLElement>('[role="radio"][data-state="checked"]') ?? el.querySelector<HTMLElement>('[role="radio"]')) : null;
      const fokus = radio ?? el;
      fokus?.focus({ preventScroll: true });
      const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      fokus?.scrollIntoView({ block: "center", behavior: kurangiGerak ? "auto" : "smooth" });
    });
  }

  function lanjut() {
    const e = validateStep(step, form);
    if (Object.keys(e).length) {
      setErrors(e);
      fokusSalah(step, e);
      return;
    }
    setErrors({});
    keLangkah(step + 1);
  }

  async function simpan() {
    if (submitting) return;
    // Periksa semua langkah (langkah sebelumnya bisa berubah lewat "Ubah" di ringkasan).
    for (let n = 1; n <= JUMLAH_LANGKAH; n++) {
      const e = validateStep(n, form);
      if (Object.keys(e).length) {
        setErrors(e);
        if (n !== step) keLangkah(n);
        fokusSalah(n, e);
        return;
      }
    }
    setSubmitError(null);
    setSubmitting(true);
    const controller = new AbortController();
    submitAbort.current = controller;
    try {
      // POST /api/v1/patients (dedup-first di server) → { patient, message, created }.
      const r = await registerPatient(formToRegisterInput(form, prefill), controller.signal);
      toast.success(r.message ?? "Pasien berhasil didaftarkan", `No. RM ${r.patient.noRm}`);
      if (onSuccess) {
        onSuccess(r.patient.noRm); // mode jembatan (ANT4): pemanggil yang menavigasi
        return;
      }
      setHasil(r);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      const e: Errors = {};
      if (err instanceof ApiError) {
        for (const f of err.fieldErrors()) {
          const m = f.path ? MEDAN_SERVER[f.path.split(".")[0]] : undefined;
          if (m && !e[m]) e[m] = f.message;
        }
      }
      const pertama = (Object.keys(e) as Medan[])[0];
      if (pertama) {
        const n = langkahMedan(pertama) ?? step;
        setErrors(e);
        if (n !== step) keLangkah(n);
        fokusSalah(n, e);
      }
      setSubmitError(err instanceof ApiError ? err.message : "Gagal menyimpan pasien. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (step < JUMLAH_LANGKAH) lanjut();
    else void simpan();
  }

  function mintaTutup() {
    if (submitting) return;
    if (kotor) setTanyaBuang(true);
    else onClose();
  }

  function daftarLagi() {
    setStep(1);
    setForm(INITIAL_FORM);
    setAwal(INITIAL_FORM);
    setErrors({});
    setHasil(null);
    setSubmitError(null);
  }

  const L = LANGKAH[step - 1];
  const nama = form.namaLengkap.trim();
  const meta = [
    form.gender === "P" ? "Perempuan" : form.gender === "L" ? "Laki-laki" : null,
    form.tanggalLahir ? formatUmur(form.tanggalLahir) : form.perkiraanUmur ? `± ${form.perkiraanUmur} tahun` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Dialog open={open} onOpenChange={(o) => !o && mintaTutup()}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!submitting}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById(idm(prefill?.nik ? "namaLengkap" : "nik"))?.focus();
        }}
        className="flex h-dvh max-h-dvh w-full max-w-full flex-col gap-0 overflow-hidden rounded-none border-0 bg-slate-50 p-0 text-foreground sm:h-[min(92dvh,54rem)] sm:max-w-3xl sm:rounded-2xl"
      >
        <DialogHeader className="gap-3 border-b border-slate-200/70 bg-white px-5 pt-4 pb-3 text-left sm:px-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pr-8">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <UserPlus className="size-4" />
            </span>
            <div className="min-w-0 flex-1 basis-48">
              <DialogTitle className="text-sm font-semibold">Pendaftaran pasien baru</DialogTitle>
              <DialogDescription className="text-xs">
                {hasil ? "Pendaftaran selesai" : "Nomor rekam medis dibuat otomatis saat disimpan. Isian bertanda * wajib."}
              </DialogDescription>
            </div>
            {!hasil && nama && (
              <div className="flex max-w-full items-center gap-2 rounded-xl bg-slate-50 py-1 pr-3 pl-1">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                    form.gender === "P" ? "bg-rose-50 text-rose-800" : form.gender === "L" ? "bg-sky-50 text-sky-800" : "bg-slate-200 text-slate-600",
                  )}
                >
                  {inisial(nama) || "?"}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="max-w-48 truncate text-[11px] font-semibold">{nama}</span>
                  {meta && <span className="text-[10.5px] text-muted-foreground tabular-nums">{meta}</span>}
                </span>
              </div>
            )}
          </div>

          {!hasil && (
            <nav aria-label="Langkah pendaftaran" className="flex flex-col gap-2">
              <ol className="grid grid-cols-4 gap-1.5">
                {LANGKAH.map((s) => {
                  const selesai = s.n < step;
                  const kini = s.n === step;
                  const isi = (
                    <>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                          kini ? "bg-emerald-600 text-white" : selesai ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {selesai ? <Check className="size-3" /> : s.n}
                      </span>
                      <span className={cn("truncate text-[11px]", kini ? "font-semibold text-foreground" : "text-muted-foreground", !kini && "max-sm:sr-only")}>
                        {s.label}
                        {selesai && <span className="sr-only"> (selesai)</span>}
                      </span>
                    </>
                  );
                  return (
                    <li key={s.n} aria-current={kini ? "step" : undefined} className="min-w-0">
                      {selesai ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => !submitting && keLangkah(s.n)}
                          className={cn("h-7 w-full min-w-0 justify-start gap-1.5 px-1.5 font-normal hover:bg-slate-100", SENTUH)}
                        >
                          {isi}
                          <span className="sr-only">, kembali ke langkah ini</span>
                        </Button>
                      ) : (
                        <span className="flex h-7 min-w-0 items-center gap-1.5 px-1.5">{isi}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
              <Meter value={step} max={JUMLAH_LANGKAH} tone="emerald" label={`Langkah ${step} dari ${JUMLAH_LANGKAH}`} />
            </nav>
          )}
        </DialogHeader>

        {hasil ? (
          <HasilDaftar hasil={hasil} onLagi={daftarLagi} onTutup={onClose} />
        ) : (
          <form id={`${id}-form`} noValidate onSubmit={kirim} aria-labelledby={`${id}-judul-langkah`} className="flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="mb-3 flex items-baseline justify-between gap-2 px-1">
                <h3 id={`${id}-judul-langkah`} ref={judulRef} tabIndex={-1} className="rounded-sm text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                  {L.label}
                </h3>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  Langkah {step} dari {JUMLAH_LANGKAH} · {L.ket}
                </span>
              </div>
              {step === 1 && <LangkahIdentitas d={form} ch={ch} galat={galat} idm={idm} />}
              {step === 2 && <LangkahSosial d={form} ch={ch} galat={galat} idm={idm} />}
              {step === 3 && <LangkahAlamat d={form} ch={ch} galat={galat} idm={idm} />}
              {step === 4 && <LangkahKontak d={form} ch={ch} galat={galat} idm={idm} onKe={keLangkah} />}
            </div>

            <DialogFooter className="flex-col gap-2 border-t border-slate-200/70 bg-white px-5 py-3 sm:flex-col sm:px-6">
              {submitError && (
                <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-[11.5px] text-rose-900">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  {submitError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="xs" onClick={mintaTutup} aria-disabled={submitting} className={cn("mr-auto aria-disabled:opacity-50", SENTUH)}>
                  Batal
                </Button>
                {step > 1 && (
                  <Button type="button" variant="outline" size="xs" onClick={() => !submitting && keLangkah(step - 1)} aria-disabled={submitting} className={cn("aria-disabled:opacity-50", SENTUH)}>
                    <ArrowLeft aria-hidden="true" />
                    Kembali
                  </Button>
                )}
                {step < JUMLAH_LANGKAH ? (
                  <Button type="submit" size="xs" className={SENTUH}>
                    Lanjut
                    <ArrowRight aria-hidden="true" />
                  </Button>
                ) : (
                  <Button type="submit" size="xs" aria-disabled={submitting} className={cn("aria-disabled:cursor-wait aria-disabled:opacity-70", SENTUH)}>
                    {submitting ? <Spinner aria-hidden="true" className="size-3" /> : <Save aria-hidden="true" />}
                    {submitting ? "Menyimpan…" : "Simpan & terbitkan No. RM"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        )}

        <Dialog open={tanyaBuang} onOpenChange={(o) => !o && setTanyaBuang(false)}>
          <DialogContent data-accent="emerald" className="max-w-sm gap-3 border-0 p-5 sm:max-w-sm" showCloseButton={false}>
            <DialogHeader className="gap-1.5 text-left">
              <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <Trash2 className="size-3.5" />
                </span>
                Buang isian pendaftaran?
              </DialogTitle>
              <DialogDescription className="text-xs/relaxed">Data pasien yang sudah diketik belum disimpan dan akan hilang.</DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-row justify-end gap-2">
              <Button type="button" variant="ghost" size="xs" onClick={() => setTanyaBuang(false)} autoFocus className={SENTUH}>
                Lanjut mengisi
              </Button>
              <Button
                type="button"
                size="xs"
                onClick={() => {
                  setTanyaBuang(false);
                  onClose();
                }}
                className={cn("bg-amber-600 text-white hover:bg-amber-700", SENTUH)}
              >
                Buang isian
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

function HasilDaftar({ hasil, onLagi, onTutup }: { hasil: RegisterResult; onLagi: () => void; onTutup: () => void }) {
  const p = hasil.patient;
  const baru = hasil.created;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-6 py-10 text-center">
      <span
        aria-hidden="true"
        className={cn("flex size-14 items-center justify-center rounded-full ring-8", baru ? "bg-emerald-100 text-emerald-700 ring-emerald-50" : "bg-amber-100 text-amber-700 ring-amber-50")}
      >
        {baru ? <Check className="size-7" strokeWidth={2.5} /> : <UserRoundCheck className="size-7" />}
      </span>
      <div role="status" className="flex flex-col gap-1">
        <p className="text-base font-semibold">{baru ? "Pasien terdaftar" : "Pasien sudah terdaftar sebelumnya"}</p>
        <p className="max-w-md text-xs/relaxed text-muted-foreground">
          {baru
            ? "Nomor rekam medis berikut berlaku seumur hidup untuk pasien ini."
            : "NIK / paspor ini sudah punya rekam medis — data lama dipakai, tidak dibuat nomor ganda. Periksa dan perbarui datanya di dasbor bila perlu."}
        </p>
      </div>
      <div className={cn("flex flex-col items-center gap-1 rounded-2xl px-8 py-4", baru ? "bg-white shadow-xs" : "bg-amber-50")}>
        <span className="text-[11px] text-muted-foreground">Nomor rekam medis</span>
        <span className="flex items-center gap-1.5">
          <span className="text-3xl font-semibold tracking-wide text-emerald-800 tabular-nums">{p.noRm}</span>
          <CopyValueButton value={p.noRm} label="No. RM" />
        </span>
        <span className="text-xs font-medium">{p.nama}</span>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {p.gender === "P" ? "Perempuan" : "Laki-laki"}
          {p.tanggalLahir ? ` · lahir ${keTeksTanggal(p.tanggalLahir)}` : ""}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 pointer-coarse:gap-y-5">
        <Button asChild size="xs" className={SENTUH}>
          <Link href={`/ehis-registration/pasien/${p.id}`}>
            Buka dasbor pasien
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
        <Button type="button" variant="outline" size="xs" onClick={onLagi} className={SENTUH}>
          <UserPlus aria-hidden="true" />
          Daftarkan pasien lain
        </Button>
        <Button type="button" variant="ghost" size="xs" onClick={onTutup} className={SENTUH}>
          Tutup
        </Button>
      </div>
    </div>
  );
}
