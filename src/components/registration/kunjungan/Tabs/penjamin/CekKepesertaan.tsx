"use client";

// Cek kepesertaan JKN (tab Ubah Penjamin). Kiri: <search><form> — cari berdasarkan No. kartu / NIK
// (radio terlihat), isian angka dengan penghitung digit, Enter = cari. Validasi saat kirim: kurang
// digit → pesan + fokus kembali (tombol tak dinonaktifkan untuk memblokir validasi). Kanan: petunjuk →
// kerangka → kartu peserta. Hasil diumumkan lewat role="status".
// Hasil (BpjsData) dipegang induk → tetap ada saat operator berpindah jenis lalu kembali.
// ⚠ Masih memakai cek kepesertaan TIRUAN (kepesertaanJknMock, nomor apa pun = aktif) — sama dengan
//   modal pendaftaran; pindah ke BFF V-Claim mengikuti docs/MOCK-JKN-KEPESERTAAN.md.

import { useId, useState, type FormEvent, type RefObject } from "react";
import { CreditCard, FlaskConical, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { MEDAN_INPUT, PilihanRadio, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import type { BpjsData, BpjsMode } from "../sep/sepTypes";
import { cariKepesertaanJkn } from "../sep/kepesertaanJknMock";
import { KartuPeserta } from "./KartuPeserta";
import { digitsOnly, isFullNoKartu } from "./penjaminConfig";

const MODE: Record<BpjsMode, { label: string; len: number; field: string }> = {
  kartu: { label: "No. kartu", len: 13, field: "No. kartu BPJS" },
  nik: { label: "NIK", len: 16, field: "NIK peserta" },
};

export function CekKepesertaan({
  defaultNoKartu, patientName, savedNoKartu, result, onResult, inputRef, pesanLuar, onPesanLuarClear, disabled,
}: {
  /** Nilai awal pencarian (No. kartu tersimpan) — induk me-remount bila nomor penuh tiba. */
  defaultNoKartu: string;
  patientName: string;
  savedNoKartu: string;
  result: BpjsData | null;
  onResult: (r: BpjsData | null) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Pesan dari induk (mis. "cek kepesertaan dulu") — tampil sampai operator mencari. */
  pesanLuar: string | null;
  onPesanLuarClear?: () => void;
  disabled?: boolean;
}) {
  const uid = useId();
  const [mode, setMode] = useState<BpjsMode>("kartu");
  // Nomor tersimpan bisa termasker (mis. 0001****7890) → hanya nomor utuh yang diisikan.
  const prefill = isFullNoKartu(defaultNoKartu) ? digitsOnly(defaultNoKartu) : "";
  const [query, setQuery] = useState(prefill);
  const [mencari, setMencari] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [umumkan, setUmumkan] = useState("");

  const m = MODE[mode];
  const lengkap = query.length === m.len;
  const dariTersimpan = mode === "kartu" && !!prefill && query === prefill;
  const idInput = `${uid}-q`;
  const idHint = `${uid}-hint`;
  const idPesan = `${uid}-pesan`;
  const pesan = galat ?? pesanLuar;

  const gantiMode = (next: string) => {
    setMode(next as BpjsMode);
    setQuery("");
    setGalat(null);
    onResult(null);
  };

  const cari = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (mencari) return;
    if (!lengkap) {
      setGalat(`${m.field} harus ${m.len} digit — baru ${query.length}.`);
      inputRef.current?.focus();
      return;
    }
    setGalat(null);
    onPesanLuarClear?.();
    setMencari(true);
    setUmumkan("");
    onResult(null);
    try {
      const data = await cariKepesertaanJkn({ mode, value: query, nama: patientName });
      onResult(data);
      setUmumkan(`Peserta ditemukan: ${data.nama}, ${data.status === "Aktif" ? "aktif" : "tidak aktif"}, hak ${data.kelas}.`);
    } catch {
      setGalat("Cek kepesertaan gagal — periksa koneksi lalu coba lagi.");
      inputRef.current?.focus();
    } finally {
      setMencari(false);
    }
  };

  return (
    // Wadah sendiri → dua kolom hanya bila kolom isian memang cukup lebar (bukan seluruh tab).
    <div className="@container">
    <div className="grid items-start gap-3 @2xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <search className="min-w-0">
        <form
          noValidate
          onSubmit={cari}
          aria-label="Cek kepesertaan JKN"
          className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset"
        >
          <PilihanRadio
            id={`${uid}-mode`}
            label="Cari berdasarkan"
            opsi={[{ value: "kartu", label: MODE.kartu.label }, { value: "nik", label: MODE.nik.label }]}
            value={mode}
            onChange={gantiMode}
          />

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={idInput} className="text-[11px] font-medium text-slate-600">{m.field}</label>
            <div className="relative">
              <Input
                ref={inputRef}
                id={idInput}
                name={mode === "kartu" ? "noKartu" : "nik"}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                maxLength={m.len}
                value={query}
                disabled={disabled}
                aria-invalid={galat ? true : undefined}
                aria-describedby={pesan ? `${idHint} ${idPesan}` : idHint}
                onChange={(e) => {
                  setQuery(digitsOnly(e.target.value).slice(0, m.len));
                  if (galat) setGalat(null);
                  if (result) onResult(null);
                }}
                className={cn(MEDAN_INPUT, "bg-white pr-14 tracking-wide tabular-nums")}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] tabular-nums",
                  lengkap ? "font-medium text-emerald-700" : "text-muted-foreground",
                )}
              >
                {query.length}/{m.len}
              </span>
            </div>
            <p id={idHint} className="text-[11px] text-muted-foreground">
              {m.len} digit angka{dariTersimpan && " · terisi dari jaminan tersimpan"}
            </p>
            {pesan && (
              <p id={idPesan} className={cn("text-[11px] font-medium", galat ? "text-rose-700" : "text-amber-800")}>
                {pesan}
              </p>
            )}
          </div>

          <Button type="submit" size="xs" disabled={disabled || mencari} className={cn(SENTUH, "w-fit")}>
            {mencari ? <Spinner /> : <Search aria-hidden="true" />}
            {mencari ? "Mencari…" : "Cek kepesertaan"}
          </Button>

          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
            <FlaskConical aria-hidden="true" className="mt-px size-3 shrink-0 text-amber-600" />
            <span>
              <span className="font-medium text-amber-800">Mode uji</span> — cek kepesertaan masih tiruan: nomor apa pun dianggap
              aktif sampai tersambung V-Claim.
            </span>
          </p>
        </form>
      </search>

      <div className="min-w-0">
        <p role="status" className="sr-only">{umumkan}</p>
        {mencari ? (
          <div aria-hidden="true" className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200/70 ring-inset">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : result ? (
          <KartuPeserta data={result} patientName={patientName} savedNoKartu={savedNoKartu} />
        ) : (
          <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-5 text-center">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
              <CreditCard className="size-4" />
            </span>
            <p className="text-xs font-medium text-slate-800">Hasil cek kepesertaan tampil di sini</p>
            <p className="max-w-xs text-[11px] text-muted-foreground">
              Status peserta, hak kelas, dan FKTP diperiksa sebelum SEP diterbitkan.
            </p>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
