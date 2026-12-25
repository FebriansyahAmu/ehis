"use client";

// Pasien (/ehis-registration/pasien) — cari pasien terdaftar, cek status kunjungan, daftarkan baru.
// • Cari di SERVER (debounce 300 ms): nama (mengandung) · No. RM / NIK (persis, saringan diabaikan).
//   Angka yang belum lengkap tidak dikirim — petunjuk meminta 8 digit RM / 16 digit NIK. Enter dengan
//   satu hasil → langsung ke dasbor; NIK tak ditemukan → tawarkan "Daftarkan pasien baru" (NIK terisi).
//   "/" memfokuskan kolom cari dari mana saja.
// • Tombol status Semua · Sedang dilayani · Perlu dilengkapi · Terdaftar hari ini = saringan + angka
//   (GET /patients/ringkasan); saring penjamin primer; urut terbaru / nama. Semua di server + cursor
//   "Muat lagi" (dulu: 50 pasien pertama lalu disaring di browser → pasien lama tak bisa dicari).
// • Klik baris → pratinjau (Sheet) untuk verifikasi identitas; "Buka" → dasbor pasien.
// • Galat muat → data terakhir tetap + "Coba lagi"; muat ulang lewat tombol atau otomatis saat tab
//   terlihat lagi > 1 menit; daftar & angka dimuat ulang sesudah modal Pasien Baru ditutup.
// • Semua tombol ukuran xs (24 px); di layar sentuh area sentuhnya diperluas ke 44 px (SENTUH).
// Komponen shadcn: Card · Button · Input · Tooltip · Sheet (PratinjauPasien) · Dialog (PasienBaruModal) · Skeleton · Empty · Alert.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RotateCw, Search, UserPlus, UserRoundSearch, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useCan } from "@/components/auth/Can";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { DOT } from "@/components/bpjs/shared/badge";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { DRAF_PASIEN_BARU, SUBJEK_UMUM, type PasienBaruPrefill } from "@/components/registration/pasien-baru/isianPasienBaru";
import { PasienBaruModal } from "@/components/registration/pasien-baru/PasienBaruModal";
import { SENTUH, SENTUH_IKON } from "@/components/registration/pasien-baru/pasienBaruShared";
import {
  getPatientRingkasan,
  searchPatients,
  type PatientListItemDTO,
  type PatientRingkasanDTO,
  type SearchPatientsParams,
} from "@/lib/api/patients";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import PratinjauPasien from "./PratinjauPasien";
import TabelPasien from "./TabelPasien";
import {
  PER_HALAMAN,
  UBIN,
  URUTAN_PENJAMIN,
  angka,
  hrefPasien,
  jenisCari,
  type JenisCari,
  type SaringPenjamin,
  type SaringUbin,
  type Urut,
} from "./pasienListShared";

const BASI_MS = 60_000;
const TUNDA_CARI = 300;

interface Halaman {
  kunci: string;
  items: PatientListItemDTO[];
  cursor: string | null;
  galat: string | null;
  waktu: number;
}

function paramsDari(q: string, penjamin: SaringPenjamin, saring: SaringUbin, urut: Urut): SearchPatientsParams {
  return {
    q: q || undefined,
    penjamin: penjamin === "semua" ? undefined : penjamin,
    saring: saring === "semua" ? undefined : saring,
    urut,
    limit: PER_HALAMAN,
    ringkas: "1",
  };
}

const PETUNJUK: Record<JenisCari, string> = {
  kosong: "Ketik nama, No. RM (8 digit), atau NIK (16 digit). Tekan / untuk mencari dari mana saja.",
  nama: "Mencari nama yang mengandung kata ini.",
  nik: "Mencari NIK persis — saringan penjamin dan status tidak dipakai.",
  rm: "Mencari No. RM persis — saringan penjamin dan status tidak dipakai.",
  angka: "Lanjutkan mengetik: No. RM 8 digit atau NIK 16 digit.",
};
const LABEL_JENIS: Partial<Record<JenisCari, string>> = { nama: "Nama", nik: "NIK", rm: "No. RM" };

const jam = (t: number) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export default function PasienListPage() {
  const id = useId();
  const router = useRouter();
  const bolehBuat = useCan()("registration.pasien", "create");
  const kolomCari = useRef<HTMLInputElement>(null);

  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [penjamin, setPenjamin] = useState<SaringPenjamin>("semua");
  const [saring, setSaring] = useState<SaringUbin>("semua");
  const [urut, setUrut] = useState<Urut>("terbaru");
  const [muat, setMuat] = useState(0);
  const [hal, setHal] = useState<Halaman | null>(null);
  const [ringkasan, setRingkasan] = useState<PatientRingkasanDTO | null>(null);
  const [lebihSibuk, setLebihSibuk] = useState(false);
  const [pratinjau, setPratinjau] = useState<PatientListItemDTO | null>(null);
  const [modal, setModal] = useState<{ prefill?: PasienBaruPrefill } | null>(null);
  const adaIsian = useAdaDraf(DRAF_PASIEN_BARU, SUBJEK_UMUM);
  const waktuRef = useRef(0);

  // Debounce kata cari; mengosongkan = seketika.
  useEffect(() => {
    const t = window.setTimeout(() => setQ(qInput.trim()), qInput.trim() ? TUNDA_CARI : 0);
    return () => window.clearTimeout(t);
  }, [qInput]);

  const jenis = jenisCari(q);
  const kunci = `${q}|${penjamin}|${saring}|${urut}|${muat}`;

  useEffect(() => {
    if (jenisCari(q) === "angka") return;
    const ac = new AbortController();
    const k = `${q}|${penjamin}|${saring}|${urut}|${muat}`;
    searchPatients(paramsDari(q, penjamin, saring, urut), ac.signal)
      .then(({ items, cursor }) => {
        if (ac.signal.aborted) return;
        const waktu = Date.now();
        waktuRef.current = waktu;
        setHal({ kunci: k, items, cursor, galat: null, waktu });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setHal((p) => ({ kunci: k, items: p?.items ?? [], cursor: p?.cursor ?? null, galat: pesanGalat(e), waktu: p?.waktu ?? 0 }));
      });
    return () => ac.abort();
  }, [q, penjamin, saring, urut, muat]);

  useEffect(() => {
    const ac = new AbortController();
    getPatientRingkasan(ac.signal)
      .then((r) => !ac.signal.aborted && setRingkasan(r))
      .catch(() => undefined); // ubin tetap menampilkan angka terakhir / tanda "—"
    return () => ac.abort();
  }, [muat]);

  useEffect(() => {
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > BASI_MS) setMuat((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => document.removeEventListener("visibilitychange", onTerlihat);
  }, []);

  // "/" → fokus ke kolom cari (kecuali sedang mengetik atau ada dialog terbuka).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']") || document.querySelector("[role='dialog']")) return;
      e.preventDefault();
      kolomCari.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const memuat = jenis !== "angka" && hal?.kunci !== kunci;
  const rows = hal?.items ?? [];
  const siap = hal !== null;
  const eksak = jenis === "nik" || jenis === "rm";
  const adaSaring = penjamin !== "semua" || saring !== "semua" || q !== "";
  const tampilJumlah = saring === "semua" && jenis === "kosong";

  const reset = () => {
    setQInput("");
    setQ("");
    setPenjamin("semua");
    setSaring("semua");
  };
  const muatUlang = () => !memuat && setMuat((n) => n + 1);
  const bukaBaru = (prefill?: PasienBaruPrefill) => setModal({ prefill });

  // Dari IGD "Triase menunggu pendaftaran" (?baru=1&nama=…) → langsung buka Pasien Baru berisi nama;
  // parameter dibuang dari URL agar muat ulang tidak membuka dialog lagi.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get("baru") !== "1") return;
    const nama = (u.searchParams.get("nama") ?? "").trim().slice(0, 120);
    // URL dibersihkan di dalam timer (bukan sebelum) agar aman terhadap efek ganda StrictMode.
    const t = setTimeout(() => {
      u.searchParams.delete("baru");
      u.searchParams.delete("nama");
      window.history.replaceState(window.history.state, "", `${u.pathname}${u.search}${u.hash}`);
      setModal({ prefill: nama ? { nama } : undefined });
    }, 0);
    return () => clearTimeout(t);
  }, []);

  function cari(e: FormEvent) {
    e.preventDefault();
    const sekarang = qInput.trim();
    if (sekarang !== q) return setQ(sekarang); // Enter sebelum debounce → cari seketika
    if (memuat) return;
    if (rows.length === 1 && q) router.push(hrefPasien(rows[0].id));
    else if (rows.length === 0 && jenis === "nik" && bolehBuat) bukaBaru({ nik: q });
  }

  async function muatLagi() {
    if (!hal?.cursor || lebihSibuk || memuat) return;
    const kunciSaat = hal.kunci;
    setLebihSibuk(true);
    try {
      const r = await searchPatients({ ...paramsDari(q, penjamin, saring, urut), cursor: hal.cursor });
      setHal((h) => {
        if (!h || h.kunci !== kunciSaat) return h;
        const ada = new Set(h.items.map((x) => x.id));
        return { ...h, items: [...h.items, ...r.items.filter((x) => !ada.has(x.id))], cursor: r.cursor };
      });
    } catch (e) {
      toast.error("Gagal memuat pasien berikutnya", pesanGalat(e));
    } finally {
      setLebihSibuk(false);
    }
  }

  const nilaiUbin = (k: SaringUbin): number | null =>
    ringkasan ? (k === "semua" ? ringkasan.total : k === "dilayani" ? ringkasan.dilayani : k === "lengkapi" ? ringkasan.lengkapi : ringkasan.hariIni) : null;

  const statusTeks = memuat
    ? "Mencari…"
    : jenis === "angka"
      ? "Menunggu No. RM / NIK lengkap"
      : eksak
        ? rows.length === 0
          ? `${jenis === "nik" ? "NIK" : "No. RM"} ini belum terdaftar`
          : `${angka(rows.length)} pasien dengan ${jenis === "nik" ? "NIK" : "No. RM"} ini`
        : `${angka(rows.length)} pasien ditampilkan${hal?.cursor ? " · masih ada lagi" : ""}${urut === "nama" ? " · urut nama" : " · terbaru didaftarkan"}`;

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Users className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Pasien</h1>
          <p className="text-xs text-muted-foreground">Cari pasien terdaftar, cek kunjungan yang sedang berjalan, atau daftarkan pasien baru</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {hal && hal.waktu > 0 && (
              <>
                Diperbarui <time dateTime={new Date(hal.waktu).toISOString()}>{jam(hal.waktu)}</time>
              </>
            )}
          </span>
          <Button variant="secondary" size="xs" onClick={muatUlang} aria-disabled={memuat} className={cn("bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60", SENTUH)}>
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> daftar pasien</span>
          </Button>
          {bolehBuat && (
            <Button size="xs" onClick={() => bukaBaru()} aria-haspopup="dialog" className={SENTUH}>
              <UserPlus aria-hidden="true" />
              Pasien baru
              {adaIsian && <TandaDraf />}
            </Button>
          )}
        </div>
      </header>

      {hal?.galat && (
        <GalatSederhana
          judul={rows.length ? "Gagal memperbarui — menampilkan data terakhir" : "Daftar pasien gagal dimuat"}
          pesan={hal.galat}
          onUlang={() => setMuat((n) => n + 1)}
        />
      )}

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={`${id}-judul`} judul="Daftar pasien" deskripsi="Klik nama untuk pratinjau identitas; Buka untuk masuk ke dasbor pasien" />

          <search aria-label="Cari dan saring pasien" className="flex flex-col gap-2.5 px-4">
            <form onSubmit={cari} className="flex flex-col gap-1">
              <label htmlFor={`${id}-cari`} className="sr-only">
                Cari pasien
              </label>
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={kolomCari}
                  id={`${id}-cari`}
                  type="search"
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="Nama pasien, No. RM, atau NIK…"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  aria-describedby={`${id}-petunjuk`}
                  className="h-10 rounded-xl border-0 bg-slate-100 pr-24 pl-9 text-sm shadow-none placeholder:text-muted-foreground/70 focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
                />
                <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
                  {LABEL_JENIS[jenis] && (
                    <span className="rounded-md bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-800 shadow-xs">{LABEL_JENIS[jenis]}</span>
                  )}
                  {memuat && q && <Spinner aria-hidden="true" className="size-3.5 text-muted-foreground" />}
                  {qInput && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setQInput("");
                        kolomCari.current?.focus();
                      }}
                      aria-label="Kosongkan pencarian"
                      className={SENTUH_IKON}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  )}
                </span>
              </div>
              <p id={`${id}-petunjuk`} className={cn("text-[11px]", jenis === "angka" ? "text-amber-800" : "text-muted-foreground")}>
                {PETUNJUK[jenis]}
              </p>
            </form>

            {/* Cari persis (NIK / No. RM) mengabaikan saringan → status, penjamin, urut diredupkan & inert. */}
            <div className={cn("flex flex-col gap-2", eksak && "opacity-50")} inert={eksak}>
              <TooltipProvider delayDuration={300}>
                <div role="group" aria-label="Saring status pasien" className="flex flex-wrap gap-1.5 pointer-coarse:gap-y-5">
                  {UBIN.map((u) => {
                    const n = nilaiUbin(u.k);
                    const aktif = saring === u.k;
                    return (
                      <Tooltip key={u.k}>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            aria-pressed={aktif}
                            onClick={() => setSaring(aktif && u.k !== "semua" ? "semua" : u.k)}
                            className={cn(
                              "h-7 gap-1.5 bg-slate-100 px-2.5 font-normal text-slate-700 hover:bg-slate-200/70",
                              "aria-pressed:bg-emerald-50 aria-pressed:text-emerald-900 aria-pressed:ring-1 aria-pressed:ring-emerald-300",
                              "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
                              SENTUH,
                            )}
                          >
                            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[u.tone])} />
                            {u.label}
                            {n === null ? (
                              <span aria-hidden="true" className="inline-block h-3 w-6 animate-pulse rounded-sm bg-slate-200 motion-reduce:animate-none" />
                            ) : (
                              <span
                                className={cn(
                                  "font-semibold tabular-nums",
                                  n === 0 ? "text-muted-foreground" : u.k === "dilayani" ? "text-emerald-800" : u.k === "lengkapi" ? "text-amber-800" : "text-foreground",
                                )}
                              >
                                {angka(n)}
                              </span>
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="text-[11px]">
                          {u.ket}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </TooltipProvider>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <SegmenFilter
                  label="Saring penjamin"
                  opsi={[
                    { value: "semua" as const, label: "Semua penjamin" },
                    ...URUTAN_PENJAMIN.map((pj) => ({ value: pj, label: pj, jumlah: tampilJumlah && ringkasan ? ringkasan.penjamin[pj] : undefined })),
                  ]}
                  value={penjamin}
                  onChange={setPenjamin}
                />
                <SegmenFilter
                  label="Urutkan pasien"
                  opsi={[
                    { value: "terbaru" as const, label: "Terbaru didaftarkan" },
                    { value: "nama" as const, label: "Nama A–Z" },
                  ]}
                  value={urut}
                  onChange={setUrut}
                />
              </div>
            </div>
          </search>

          <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
            {siap ? statusTeks : "Memuat daftar pasien…"}
          </p>

          {!siap ? (
            <div className="px-4">
              <KerangkaDaftar baris={6} tinggi="h-12" />
            </div>
          ) : rows.length === 0 && !memuat ? (
            eksak && jenis === "nik" ? (
              <KosongData ikon={UserRoundSearch} judul="NIK belum terdaftar" deskripsi="Pastikan NIK sesuai KTP. Bila benar pasien baru, daftarkan dengan NIK ini.">
                {bolehBuat && (
                  <Button size="xs" onClick={() => bukaBaru({ nik: q })} aria-haspopup="dialog" className={SENTUH}>
                    <UserPlus aria-hidden="true" />
                    Daftarkan pasien baru
                  </Button>
                )}
              </KosongData>
            ) : !adaSaring && ringkasan?.total === 0 ? (
              <KosongData ikon={Users} judul="Belum ada pasien" deskripsi="Pasien yang didaftarkan di loket, kiosk, atau Mobile JKN akan tampil di sini.">
                {bolehBuat && (
                  <Button size="xs" onClick={() => bukaBaru()} aria-haspopup="dialog" className={SENTUH}>
                    <UserPlus aria-hidden="true" />
                    Pasien baru
                  </Button>
                )}
              </KosongData>
            ) : (
              <SaringKosong
                pesan={jenis === "rm" ? "No. RM ini belum terdaftar. Periksa kembali nomornya." : "Tidak ada pasien yang cocok dengan pencarian atau saringan ini."}
                onReset={reset}
              />
            )
          ) : (
            <div className={cn("px-2 transition-opacity", memuat && "opacity-60")}>
              <TabelPasien rows={rows} caption={`Daftar pasien — ${statusTeks}`} onPratinjau={setPratinjau} />
            </div>
          )}

          {siap && hal?.cursor && !eksak && rows.length > 0 && (
            <div className="flex justify-center px-4">
              <Button variant="secondary" size="xs" onClick={muatLagi} aria-disabled={lebihSibuk || memuat} className={cn("aria-disabled:cursor-wait aria-disabled:opacity-60", SENTUH)}>
                {lebihSibuk && <Spinner aria-hidden="true" className="size-3" />}
                {lebihSibuk ? "Memuat…" : `Muat ${PER_HALAMAN} pasien lagi`}
              </Button>
            </div>
          )}
        </section>
      </Card>

      <PratinjauPasien pasien={pratinjau} onTutup={() => setPratinjau(null)} />

      <PasienBaruModal
        open={modal !== null}
        prefill={modal?.prefill}
        onClose={() => {
          setModal(null);
          setMuat((n) => n + 1);
        }}
      />
    </div>
  );
}
