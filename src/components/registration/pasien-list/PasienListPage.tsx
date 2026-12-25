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
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { DRAF_PASIEN_BARU, SUBJEK_UMUM, type PasienBaruPrefill } from "@/components/registration/pasien-baru/isianPasienBaru";
import { PasienBaruModal } from "@/components/registration/pasien-baru/PasienBaruModal";
import { SENTUH, SENTUH_IKON } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { PatientListItemDTO } from "@/lib/api/patients";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import { cn } from "@/lib/ui/utils";
import PratinjauPasien from "./PratinjauPasien";
import TabelPasien from "./TabelPasien";
import { SARINGAN_AWAL } from "./daftarPasien";
import { PER_HALAMAN, UBIN, URUTAN_PENJAMIN, angka, hrefPasien, type JenisCari, type SaringUbin, type Urut } from "./pasienListShared";
import { useDaftarPasien, type DaftarPasienDimuat } from "./useDaftarPasien";

const PETUNJUK: Record<JenisCari, string> = {
  kosong: "Ketik nama, No. RM (8 digit), atau NIK (16 digit). Tekan / untuk mencari dari mana saja.",
  nama: "Mencari nama yang mengandung kata ini.",
  nik: "Mencari NIK persis — saringan penjamin dan status tidak dipakai.",
  rm: "Mencari No. RM persis — saringan penjamin dan status tidak dipakai.",
  angka: "Lanjutkan mengetik: No. RM 8 digit atau NIK 16 digit.",
};
const LABEL_JENIS: Partial<Record<JenisCari, string>> = { nama: "Nama", nik: "NIK", rm: "No. RM" };

function teksStatus({
  daftar, galat, mencari, sesuai, jenis, urut,
}: Pick<DaftarPasienDimuat, "daftar" | "galat" | "mencari" | "sesuai" | "jenis"> & { urut: Urut }): string {
  if (!daftar) return galat ? "Daftar pasien belum bisa dimuat" : "Memuat daftar pasien…";
  if (mencari) return "Mencari…";
  if (!sesuai) return "Hasil pencarian belum bisa dimuat";
  if (jenis === "angka") return "Menunggu No. RM / NIK lengkap";
  const jumlah = daftar.items.length;
  if (jenis === "nik" || jenis === "rm") {
    const sebutan = LABEL_JENIS[jenis];
    return jumlah === 0 ? `${sebutan} ini belum terdaftar` : `${angka(jumlah)} pasien dengan ${sebutan} ini`;
  }
  return [
    `${angka(jumlah)} pasien ditampilkan`,
    daftar.cursor && "masih ada lagi",
    urut === "nama" ? "urut nama" : "terbaru didaftarkan",
  ].filter(Boolean).join(" · ");
}

function judulGalat(adaBaris: boolean, sesuai: boolean): string {
  if (!adaBaris) return "Daftar pasien gagal dimuat";
  return sesuai ? "Gagal memperbarui — menampilkan data terakhir" : "Pencarian gagal. Yang tampil masih hasil sebelumnya";
}

const jam = (t: number) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export default function PasienListPage() {
  const id = useId();
  const router = useRouter();
  const bolehBuat = useCan()("registration.pasien", "create");
  const kolomCari = useRef<HTMLInputElement>(null);

  const {
    saringan, ubah, q, jenis, cariSekarang, daftar, ringkasan, galat, memuat, mencari, sesuai, muatSemua, muatLagi, menambah,
  } = useDaftarPasien();
  const { kata, penjamin, saring, urut } = saringan;
  const [pratinjau, setPratinjau] = useState<PatientListItemDTO | null>(null);
  const [modal, setModal] = useState<{ prefill?: PasienBaruPrefill } | null>(null);
  const adaIsian = useAdaDraf(DRAF_PASIEN_BARU, SUBJEK_UMUM);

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

  const rows = daftar?.items ?? [];
  const eksak = jenis === "nik" || jenis === "rm";
  const adaSaring = penjamin !== "semua" || saring !== "semua" || q !== "";
  const tampilJumlah = saring === "semua" && jenis === "kosong";

  const reset = () => ubah({ ...SARINGAN_AWAL, urut });
  const muatUlang = () => !memuat && !menambah && muatSemua();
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
    if (kata.trim() !== q) return cariSekarang();
    if (!sesuai) return;
    if (rows.length === 1 && q) router.push(hrefPasien(rows[0].id));
    else if (rows.length === 0 && jenis === "nik" && bolehBuat) bukaBaru({ nik: q });
  }

  const nilaiUbin = (k: SaringUbin): number | null =>
    ringkasan ? (k === "semua" ? ringkasan.total : k === "dilayani" ? ringkasan.dilayani : k === "lengkapi" ? ringkasan.lengkapi : ringkasan.hariIni) : null;

  const statusTeks = teksStatus({ daftar, galat, mencari, sesuai, jenis, urut });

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
            {daftar && (
              <>
                Diperbarui <time dateTime={new Date(daftar.waktu).toISOString()}>{jam(daftar.waktu)}</time>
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

      {galat && (
        <GalatSederhana
          judul={judulGalat(rows.length > 0, sesuai)}
          pesan={galat}
          onUlang={muatSemua}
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
                  value={kata}
                  onChange={(e) => ubah({ kata: e.target.value })}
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
                  {mencari && q && <Spinner aria-hidden="true" className="size-3.5 text-muted-foreground" />}
                  {kata && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        ubah({ kata: "" });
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
                            onClick={() => ubah({ saring: aktif && u.k !== "semua" ? "semua" : u.k })}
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
                  onChange={(pilihan) => ubah({ penjamin: pilihan })}
                />
                <SegmenFilter
                  label="Urutkan pasien"
                  opsi={[
                    { value: "terbaru" as const, label: "Terbaru didaftarkan" },
                    { value: "nama" as const, label: "Nama A–Z" },
                  ]}
                  value={urut}
                  onChange={(pilihan) => ubah({ urut: pilihan })}
                />
              </div>
            </div>
          </search>

          <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
            {statusTeks}
          </p>

          {!daftar ? (
            !galat && (
              <div className="px-4">
                <KerangkaDaftar baris={6} tinggi="h-12" />
              </div>
            )
          ) : rows.length === 0 && sesuai ? (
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
            <div className={cn("px-2 transition-opacity", !sesuai && "opacity-60")}>
              <TabelPasien rows={rows} caption={`Daftar pasien — ${statusTeks}`} onPratinjau={setPratinjau} />
            </div>
          )}

          {daftar?.cursor && !eksak && rows.length > 0 && (
            <div className="flex justify-center px-4">
              <Button variant="secondary" size="xs" onClick={muatLagi} aria-disabled={menambah || memuat} className={cn("aria-disabled:cursor-wait aria-disabled:opacity-60", SENTUH)}>
                {menambah && <Spinner aria-hidden="true" className="size-3" />}
                {menambah ? "Memuat…" : `Muat ${PER_HALAMAN} pasien lagi`}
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
          muatSemua();
        }}
      />
    </div>
  );
}
