"use client";

// Tab Update SEP (detail kunjungan registrasi) — memperbarui SEP TERBIT milik kunjungan ini lewat
// V-Claim `SEP/2.0/update` (PATCH /kunjungan/:id/sep). Dulu tab ini berisi wizard "buat SEP baru"
// dengan data tiruan yang tak pernah menyentuh SEP kunjungan (penerbitan = tab Ubah Penjamin).
// • Ringkasan SEP (No. SEP + salin, status, data inti) · isian yang boleh diubah V-Claim per bagian
//   (lencana "Diubah") · kolom samping: daftar perubahan (sebelum → sesudah) + "Dikelola di tab
//   lain" (rujukan, jaminan kecelakaan, cetak, tanggal pulang).
// • Kirim = bilah lengket → validasi (galat tampil sesudah Kirim, fokus ke galat pertama) → dialog
//   konfirmasi berisi perubahan → toast. Ditolak BPJS / bentrok versi → pesan di dialog; bentrok →
//   tombol Muat ulang. Perubahan belum dikirim bertahan antartab (memori) + peringatan tutup halaman.
// • Bukan BPJS / SEP belum terbit / pasien demo → keadaan kosong + arah ke tab yang tepat.
//   Kunjungan dibatalkan / tanpa izin → hanya-baca.
// Tombol xs; aksen emerald. Komponen shadcn: Card · Button · Input · Textarea · Switch · RadioGroup ·
// Popover · Command · Dialog · Skeleton · Empty.

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, FileWarning, Info, Lock, RotateCcw, Send, ShieldOff, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCan } from "@/components/auth/Can";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { ApiError } from "@/lib/api/client";
import { getKunjungan } from "@/lib/api/kunjungan";
import { updateSepKunjungan } from "@/lib/api/sep/updateSep";
import type { KunjunganRecord } from "@/lib/data";
import type { KunjunganDTO } from "@/lib/schemas/kunjungan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../KunjunganTabs";
import { Catatan } from "./kecelakaan/kecelakaanShared";
import { KonfirmasiRujukan, type PermintaanKonfirmasi } from "./rujukan/KonfirmasiRujukan";
import { getIcdName } from "./rujukan/rujukanTypes";
import { namaDpjp, useDpjpBpjs } from "./updateSep/PilihDpjp";
import { SepIsian } from "./updateSep/SepIsian";
import { KartuSep, KartuTerkait } from "./updateSep/SepRingkasan";
import {
  URUTAN_MEDAN, daftarBeda, dariSep, keInput, validasi,
  type FormSep, type MedanSep,
} from "./updateSep/updateSepTypes";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Perubahan belum dikirim per kunjungan — bertahan saat pindah tab; dipulihkan hanya bila versi SEP sama.
const DRAF = new Map<string, { form: FormSep; version: number }>();

type Data = Pick<KunjunganDTO, "sep" | "rujukan" | "sepError" | "kodeIcdMasuk" | "diagnosaMasuk">;

function fokusKe(id: string) {
  const el = document.getElementById(id);
  const target =
    el?.tagName === "FIELDSET"
      ? (el.querySelector<HTMLElement>("[role=radio][data-state=checked]") ?? el.querySelector<HTMLElement>("[role=radio]"))
      : el;
  target?.focus({ preventScroll: true });
  (target ?? el)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export function UpdateSEPForm({
  kunjungan,
  onNavigate,
}: {
  kunjungan: KunjunganRecord;
  onNavigate?: (id: KunjunganTabId) => void;
}) {
  const id = useId();
  const can = useCan();
  const db = UUID_RE.test(kunjungan.id);
  const bpjs = /bpjs/i.test(kunjungan.penjamin ?? "");
  const terkunci =
    kunjungan.status === "Dibatalkan"
      ? "Kunjungan dibatalkan — SEP hanya dapat dilihat."
      : db && !can("registration.kunjungan", "update")
        ? "Anda tidak punya izin mengubah kunjungan ini — SEP hanya dapat dilihat."
        : null;

  const [muat, setMuat] = useState<"memuat" | "siap" | "galat">(db && bpjs ? "memuat" : "siap");
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [ulang, setUlang] = useState(0);
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<FormSep | null>(null);
  const [dipulihkan, setDipulihkan] = useState(false);
  const [coba, setCoba] = useState(false);
  const [konflik, setKonflik] = useState(false);
  const [minta, setMinta] = useState<PermintaanKonfirmasi | null>(null);
  const { daftar: dpjp, galat: dpjpGalat } = useDpjpBpjs();

  useEffect(() => {
    if (!db || !bpjs) return;
    const ac = new AbortController();
    getKunjungan(kunjungan.id, ac.signal)
      .then((d) => {
        const sep = d.sep;
        const c = DRAF.get(kunjungan.id);
        const pulihkan = !!sep && !!c && c.version === sep.version;
        if (!pulihkan) DRAF.delete(kunjungan.id);
        setData({ sep, rujukan: d.rujukan, sepError: d.sepError, kodeIcdMasuk: d.kodeIcdMasuk, diagnosaMasuk: d.diagnosaMasuk });
        setForm(sep ? (pulihkan && c ? c.form : dariSep(sep)) : null);
        setDipulihkan(pulihkan);
        setKonflik(false);
        setMuat("siap");
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setGalatMuat(e instanceof Error && e.message ? e.message : "Data SEP gagal dimuat.");
        setMuat("galat");
      });
    return () => ac.abort();
  }, [db, bpjs, kunjungan.id, ulang]);

  const sep = data?.sep ?? null;
  const ranap = sep?.jnsPelayanan === "RawatInap";
  const awal = sep ? dariSep(sep) : null;
  const beda = sep && form && awal ? daftarBeda(awal, form, ranap, (k) => namaDpjp(dpjp, k)) : [];
  const bedaSet = new Set<MedanSep>(beda.flatMap((r) => (r.medan === "naikKelas" ? ["naikKelas", "klsRawatNaik", "pembiayaan", "penanggungJawab"] as MedanSep[] : [r.medan])));
  const berubah = beda.length > 0;
  // Galat tampil sesudah Kirim pertama, lalu mengikuti isian (hilang begitu diperbaiki).
  const galat = coba && form ? validasi(form, ranap) : {};

  // Simpan draf ke memori selama ada perubahan.
  useEffect(() => {
    if (!sep || !form) return;
    if (berubah) DRAF.set(kunjungan.id, { form, version: sep.version });
    else DRAF.delete(kunjungan.id);
  }, [berubah, form, sep, kunjungan.id]);

  // Peringatan saat menutup / memuat ulang halaman dengan perubahan belum dikirim.
  useEffect(() => {
    if (!berubah) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [berubah]);

  const set = <K extends MedanSep>(k: K, v: FormSep[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const muatUlang = () => {
    setMuat("memuat");
    setGalatMuat(null);
    setUlang((n) => n + 1);
  };

  function ajukan(e: FormEvent) {
    e.preventDefault();
    if (!sep || !form || terkunci || !berubah) return;
    const g = validasi(form, ranap);
    setCoba(true);
    const pertama = URUTAN_MEDAN.find((m) => g[m]);
    if (pertama) {
      requestAnimationFrame(() => fokusKe(`${id}-${pertama}`));
      return;
    }
    const kirim = keInput(form, sep.version, ranap);
    setMinta({
      judul: "Kirim perubahan SEP ke BPJS?",
      deskripsi: `SEP ${sep.noSep} diperbarui di V-Claim, lalu disimpan di EHIS.`,
      baris: beda.map((r) => [
        r.label,
        <span key={r.medan}>
          <span className="font-normal text-muted-foreground line-through decoration-slate-400">{r.sebelum}</span>
          <ArrowRight aria-label="menjadi" className="mx-1 inline size-3 text-slate-400" />
          {r.sesudah}
        </span>,
      ]),
      dampak: "Bila BPJS menolak, tidak ada yang berubah. Rujukan dan jaminan kecelakaan pada SEP tidak ikut diubah.",
      nada: "amber",
      labelAksi: "Kirim ke BPJS",
      ikonAksi: Send,
      labelSibuk: "Mengirim…",
      jalankan: async () => {
        try {
          const { data: baru } = await updateSepKunjungan(kunjungan.id, kirim);
          DRAF.delete(kunjungan.id);
          setData((d) => (d ? { ...d, sep: baru } : d));
          setForm(dariSep(baru));
          setCoba(false);
          setDipulihkan(false);
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) setKonflik(true);
          throw new Error(err instanceof Error && err.message ? err.message : "Gagal mengirim perubahan SEP.");
        }
      },
      sesudah: () => toast.success("SEP diperbarui", sep.noSep ?? undefined),
    });
  }

  const buang = () => {
    if (!sep) return;
    DRAF.delete(kunjungan.id);
    setForm(dariSep(sep));
    setCoba(false);
    setDipulihkan(false);
  };

  const kepala = (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 id={`${id}-judul`} className="text-base font-semibold text-slate-900">Update SEP</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Perbarui SEP terbit untuk kunjungan <span className="font-medium text-slate-700 tabular-nums">{kunjungan.noKunjungan}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <BadgeNada tone={bpjs ? "teal" : "slate"}>{kunjungan.penjamin || "Umum"}</BadgeNada>
        {sep && muat === "siap" && (berubah ? <BadgeNada tone="amber" titik>Belum dikirim</BadgeNada> : <BadgeNada tone="emerald" titik>Sesuai BPJS</BadgeNada>)}
      </div>
    </header>
  );

  const keUbahPenjamin = onNavigate ? (
    <Button type="button" size="xs" onClick={() => onNavigate("penjamin")} className={SENTUH}>
      Buka Ubah Penjamin
      <ArrowRight aria-hidden="true" />
    </Button>
  ) : null;

  let isi: ReactNode;
  if (!bpjs) {
    isi = (
      <Card className={cn(KARTU, "rounded-xl shadow-xs")}>
        <KosongData ikon={ShieldOff} judul="Bukan peserta BPJS Kesehatan" deskripsi="SEP hanya ada pada kunjungan berpenjamin BPJS. Ganti penjamin bila pasien memakai BPJS.">
          {keUbahPenjamin}
        </KosongData>
      </Card>
    );
  } else if (!db) {
    isi = (
      <Card className={cn(KARTU, "rounded-xl shadow-xs")}>
        <KosongData
          ikon={Info}
          judul="Pasien demo"
          deskripsi={kunjungan.noSEP ? `SEP contoh ${kunjungan.noSEP} tidak tersimpan di server, jadi tidak bisa diperbarui.` : "Data demo tidak punya SEP di server."}
        />
      </Card>
    );
  } else if (muat === "memuat") {
    isi = (
      <div aria-busy="true" aria-label="Memuat SEP" className="flex flex-col gap-3">
        <Skeleton className="h-32 rounded-xl" />
        <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    );
  } else if (muat === "galat") {
    isi = (
      <Catatan
        nada="rose"
        ikon={TriangleAlert}
        peran="alert"
        judul="Data SEP gagal dimuat"
        aksi={
          <Button type="button" variant="outline" size="xs" onClick={muatUlang} className={SENTUH}>
            <RotateCcw aria-hidden="true" />
            Coba lagi
          </Button>
        }
      >
        {galatMuat}
      </Catatan>
    );
  } else if (!sep || sep.status !== "Terbit" || !form) {
    const gagal = data?.sepError;
    isi = (
      <Card className={cn(KARTU, "rounded-xl shadow-xs")}>
        <KosongData
          ikon={FileWarning}
          judul={sep?.status === "Batal" ? "SEP sudah dibatalkan" : "SEP belum terbit"}
          deskripsi={
            gagal
              ? `Penerbitan terakhir ditolak BPJS (${gagal.code}: ${gagal.message}). Terbitkan ulang lewat tab Ubah Penjamin.`
              : "Tab ini memperbarui SEP yang sudah terbit. Terbitkan SEP lewat tab Ubah Penjamin."
          }
        >
          {sep?.status !== "Batal" && keUbahPenjamin}
        </KosongData>
      </Card>
    );
  } else {
    const saranKunjungan = data?.kodeIcdMasuk
      ? { opsi: { code: data.kodeIcdMasuk, name: data.diagnosaMasuk || getIcdName(data.kodeIcdMasuk) }, sumber: "kunjungan ini" }
      : null;
    isi = (
      <>
        <KartuSep sep={sep} />
        {(terkunci || dipulihkan || konflik) && (
          <div className="flex flex-col gap-2">
            {terkunci && <Catatan nada="amber" ikon={Lock}>{terkunci}</Catatan>}
            {konflik && (
              <Catatan
                nada="rose"
                ikon={TriangleAlert}
                peran="alert"
                judul="SEP diubah petugas lain"
                aksi={
                  <Button type="button" variant="outline" size="xs" onClick={muatUlang} className={SENTUH}>
                    <RotateCcw aria-hidden="true" />
                    Muat ulang
                  </Button>
                }
              >
                Muat ulang untuk melihat data terbaru, lalu ulangi perubahan Anda.
              </Catatan>
            )}
            {dipulihkan && !terkunci && (
              <Catatan
                nada="sky"
                ikon={RotateCcw}
                aksi={
                  <Button type="button" variant="ghost" size="xs" onClick={buang} className={cn(SENTUH, "text-sky-900 hover:bg-sky-100")}>
                    Buang
                  </Button>
                }
              >
                Perubahan yang belum dikirim sejak tab ini terakhir dibuka dipulihkan.
              </Catatan>
            )}
          </div>
        )}
        <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_20rem]">
          <form noValidate aria-labelledby={`${id}-judul`} onSubmit={ajukan} className="flex min-w-0 flex-col gap-4">
            <fieldset disabled={!!terkunci} className="m-0 min-w-0 border-0 p-0">
              <legend className="sr-only">Isian SEP yang dapat diperbarui</legend>
              <SepIsian
                idDasar={id}
                sep={sep}
                rujukan={data?.rujukan ?? null}
                saranKunjungan={saranKunjungan}
                form={form}
                set={set}
                galat={galat}
                beda={bedaSet}
                dpjp={dpjp}
                dpjpGalat={dpjpGalat}
              />
            </fieldset>
            {!terkunci && (
              <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 px-3 py-2.5 shadow-md ring-1 ring-slate-200 backdrop-blur supports-backdrop-filter:bg-white/80">
                <p role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                  <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", berubah ? "bg-amber-500" : "bg-emerald-500")} />
                  <span className={berubah ? "font-medium text-amber-900" : "text-muted-foreground"}>
                    {berubah ? `${beda.length} perubahan belum dikirim` : "SEP sesuai data di BPJS"}
                  </span>
                </p>
                <div className="flex items-center gap-1.5">
                  {berubah && (
                    <Button type="button" variant="ghost" size="xs" onClick={buang} className={SENTUH}>
                      Batalkan perubahan
                    </Button>
                  )}
                  <Button type="submit" size="xs" disabled={!berubah} className={SENTUH}>
                    <Send aria-hidden="true" />
                    Kirim ke BPJS
                  </Button>
                </div>
              </div>
            )}
          </form>

          <aside aria-label="Ringkasan perubahan SEP" className="flex min-w-0 flex-col gap-4">
            <Card className={cn(KARTU, "gap-2.5 rounded-xl p-4 shadow-xs")}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Perubahan</h3>
                <span className="text-xs text-muted-foreground tabular-nums">{beda.length}</span>
              </div>
              {berubah ? (
                <ul className="flex flex-col gap-2">
                  {beda.map((r) => (
                    <li key={r.medan} className="rounded-lg bg-amber-50/70 px-2.5 py-2 ring-1 ring-amber-200/70 ring-inset">
                      <p className="text-[11px] font-medium text-amber-900">{r.label}</p>
                      <p className="text-[11px] text-slate-500 line-through decoration-slate-400 wrap-break-word">{r.sebelum}</p>
                      <p className="text-xs text-slate-900 wrap-break-word">{r.sesudah}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada perubahan. Ubah isian di kiri — daftar ini terisi otomatis.</p>
              )}
            </Card>
            <KartuTerkait sep={sep} rujukan={data?.rujukan ?? null} onNavigate={onNavigate} bolehHubBpjs={can("bpjs.sep", "read")} />
          </aside>
        </div>
      </>
    );
  }

  return (
    <div data-accent="emerald" className="@container flex w-full flex-col gap-4 text-foreground">
      {kepala}
      {isi}
      <KonfirmasiRujukan permintaan={minta} onTutup={() => setMinta(null)} />
    </div>
  );
}
