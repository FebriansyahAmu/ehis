"use client";

// Rujukan masuk (FKTP / FKRTL → RS ini) — dipakai tab Surat Rujukan (tautkan ke SEP kunjungan)
// dan langkah Rujukan modal Daftar Kunjungan (pilih untuk SEP baru). Data = V-Claim lewat
// cariRujukanMasuk (sama dengan halaman Rujukan BPJS; dulu mock lokal yang selalu mengembalikan
// peserta yang sama). No. kartu pasien → dicari OTOMATIS saat panel dibuka; petugas tetap bisa
// mengetik No. rujukan dari surat. Hasil + detail = komponen hub BPJS (RujukanMasukHasil), aksi
// "Pakai" di kaki detail — nonaktif untuk rujukan kedaluwarsa / belum berlaku, dengan alasan.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ChevronDown, CreditCard, FileText, FlaskConical, Link2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import RujukanMasukHasil from "@/components/bpjs/rujukan/RujukanMasukHasil";
import { cariRujukanMasuk } from "@/components/bpjs/rujukan/cariRujukanMasuk";
import { PANJANG_KARTU, SAMPLE_CARI, modeDari, statusBerlaku, validasiCari, type HasilMasuk } from "@/components/bpjs/rujukan/rujukanShared";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { RujukanRecord } from "@/lib/bpjs/bpjsShared";
import { cn } from "@/lib/ui/utils";

const KARTU_RE = /^\d{13}$/;

export function RujukanMasukPanel({
  noKartu,
  terpilih = null,
  labelPilih = "Pakai untuk SEP",
  labelTerpilih = "Dipilih",
  onPick,
  terkunci = null,
}: {
  /** No. kartu BPJS pasien — 13 digit → dicari otomatis. */
  noKartu: string;
  /** No. rujukan yang sedang tertaut / dipilih. */
  terpilih?: string | null;
  labelPilih?: string;
  labelTerpilih?: string;
  /** Tanpa onPick → hanya lihat (tanpa tombol aksi). */
  onPick?: (r: RujukanRecord) => void;
  /** Alasan aksi dinonaktifkan (kunjungan dibatalkan / tanpa izin). */
  terkunci?: string | null;
}) {
  const id = useId();
  const awal = KARTU_RE.test(noKartu.trim()) ? noKartu.trim() : "";
  const [q, setQ] = useState(awal);
  const [salah, setSalah] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilMasuk>(() => (awal ? { status: "loading", q: awal, mode: "kartu" } : { status: "idle" }));
  const [dilihat, setDilihat] = useState<string | null>(null);
  const [nomor, setNomor] = useState(0);
  const req = useRef(0);
  const disentuh = useRef(false); // petugas sudah mencari sendiri → jangan timpa dengan cari otomatis
  const inputRef = useRef<HTMLInputElement>(null);

  // Cari otomatis rujukan milik kartu pasien. setState hanya di callback async.
  useEffect(() => {
    if (!awal || disentuh.current) return;
    const rid = ++req.current;
    let batal = false;
    void cariRujukanMasuk(awal).then((h) => {
      if (batal || rid !== req.current || disentuh.current) return;
      setQ(awal);
      setHasil({ status: "done", q: awal, ...h });
    });
    return () => {
      batal = true;
    };
  }, [awal]);

  async function cari(kata: string) {
    disentuh.current = true;
    const rid = ++req.current;
    setHasil({ status: "loading", q: kata, mode: modeDari(kata) });
    setDilihat(null);
    setNomor((n) => n + 1);
    const h = await cariRujukanMasuk(kata);
    if (rid !== req.current) return; // sudah disusul pencarian lain
    setHasil({ status: "done", q: kata, ...h });
  }

  function kirim(e: FormEvent) {
    e.preventDefault();
    const kata = q.trim();
    const g = validasiCari(kata);
    setSalah(g);
    if (g) {
      inputRef.current?.focus();
      return;
    }
    if (hasil.status === "loading" && hasil.q === kata) return;
    void cari(kata);
  }

  const kata = q.trim();
  const mode = kata ? modeDari(kata) : null;
  const IkonMode = mode === "kartu" ? CreditCard : FileText;
  const sibuk = hasil.status === "loading";

  function aksi(r: RujukanRecord) {
    if (terpilih === r.noRujukan) {
      return (
        <BadgeNada tone="emerald" titik>
          {labelTerpilih}
        </BadgeNada>
      );
    }
    if (!onPick) return null;
    const b = statusBerlaku(r.masaBerlaku.from, r.masaBerlaku.to);
    const tidakBerlaku = b.tone === "rose" || b.label === "Belum berlaku";
    const alasan = terkunci ?? (tidakBerlaku ? `Rujukan ${b.label.toLowerCase()} — tidak bisa dipakai untuk SEP.` : null);
    return (
      <>
        {alasan && (
          <p id={`${id}-alasan`} className="mr-auto text-[11px] text-muted-foreground">
            {alasan}
          </p>
        )}
        <Button type="button" size="xs" onClick={() => onPick(r)} disabled={!!alasan} aria-describedby={alasan ? `${id}-alasan` : undefined} className={SENTUH}>
          <Link2 aria-hidden="true" />
          {terpilih ? "Ganti dengan rujukan ini" : labelPilih}
        </Button>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Card className={cn(KARTU, "gap-1.5 p-4")}>
        <form role="search" aria-label="Cari rujukan masuk" noValidate onSubmit={kirim} className="flex flex-col gap-1">
          <label htmlFor={`${id}-q`} className="text-[11px] font-medium text-slate-600">
            No. kartu BPJS atau No. rujukan
          </label>
          <div className="relative">
            <IkonMode aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              id={`${id}-q`}
              value={q}
              onChange={(e) => {
                const v = e.target.value.replace(/\s+/g, "");
                setQ(v);
                if (salah && !validasiCari(v.trim())) setSalah(null);
              }}
              placeholder="mis. 0001234567892 atau No. surat rujukan"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={40}
              aria-invalid={salah ? true : undefined}
              aria-describedby={salah ? `${id}-hint ${id}-err` : `${id}-hint`}
              className="h-9 rounded-lg border-0 bg-slate-100 pr-24 pl-9 text-base tracking-wide shadow-none tabular-nums placeholder:tracking-normal placeholder:text-muted-foreground/70 focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm aria-invalid:bg-rose-50 aria-invalid:ring-1 aria-invalid:ring-rose-300"
            />
            <Button type="submit" size="xs" aria-disabled={sibuk} className={cn(SENTUH, "absolute top-1/2 right-1.5 -translate-y-1/2 aria-disabled:cursor-wait")}>
              {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Search aria-hidden="true" />}
              {sibuk ? "Mencari…" : "Cari"}
            </Button>
          </div>
          <p id={`${id}-hint`} className="text-[11px] text-muted-foreground tabular-nums">
            {mode === "kartu"
              ? `Dibaca sebagai No. kartu · ${kata.length}/${PANJANG_KARTU} digit · FKTP dan rumah sakit dicari sekaligus`
              : mode === "rujukan"
                ? "Dibaca sebagai No. rujukan · FKTP dan rumah sakit dicari sekaligus"
                : "Rujukan dari FKTP (puskesmas/klinik) dan rumah sakit lain dicari sekaligus"}
          </p>
          {salah && (
            <p id={`${id}-err`} className="text-[11px] text-rose-700">
              {salah}
            </p>
          )}
        </form>

        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="link" size="xs" className="group h-6 w-fit px-0 text-[11px] font-normal text-muted-foreground hover:text-foreground">
              <FlaskConical aria-hidden="true" />
              Data uji (mock)
              <ChevronDown aria-hidden="true" className="transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-wrap gap-1.5 pt-1">
            {SAMPLE_CARI.map((s) => (
              <Button
                key={s.value}
                type="button"
                variant="secondary"
                size="xs"
                onClick={() => {
                  setQ(s.value);
                  setSalah(null);
                  void cari(s.value);
                }}
                className="max-w-full bg-slate-100 font-normal text-slate-700 hover:bg-emerald-50"
              >
                {s.label}
                <span className="truncate text-muted-foreground">· {s.hint}</span>
              </Button>
            ))}
          </CollapsibleContent>
        </Collapsible>
      </Card>

      <RujukanMasukHasil
        key={nomor}
        hasil={hasil}
        terpilih={dilihat}
        onPilih={setDilihat}
        onUlang={() => {
          if (hasil.status !== "idle") void cari(hasil.q);
        }}
        aksiDetail={aksi}
      />
    </div>
  );
}
