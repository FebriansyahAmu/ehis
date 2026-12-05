"use client";

// Kartu "Register SITB" (C-A20) di atas tab Koding iDRG & INA-CBG — tampil hanya bila klaim ber-diagnosa TB
// (A15–A19, dari koding klaim atau diagnosa klinis) atau masih punya nomor tervalidasi.
// • Belum tervalidasi → isian No. Register + Validasi (sitb_validate). Final klaim tertahan sampai valid (E2066).
// • Tervalidasi → nomor, siapa/kapan, dan Batalkan validasi (dialog konfirmasi). Ganti nomor = batalkan dulu.
// • Sesudah final klaim → hanya-baca (buka final klaim dulu, E2009).
// Isian: galat tampil sesudah interaksi (blur dengan isi, atau tekan Validasi); `aria-invalid` "false" sampai
// galat tampil dan pesan galat masuk `aria-describedby` hanya saat tampil; Validasi gagal → fokus kembali ke isian;
// galat saat blur diumumkan lewat live region halaman (`umumkan`), sedikit tertunda.
// Komponen shadcn: Card · Input · Label · Button · Spinner + BatalSitbDialog.

import { useId, useRef, useState, type FormEvent } from "react";
import { AlertCircle, ClipboardCheck, ShieldCheck, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api/client";
import { validasiSitb } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { waktu } from "../shared/klaimLabel";
import { BadgeNada, GalatSederhana, KARTU, pesanGalat } from "../shared/klaimUi";
import BatalSitbDialog from "./BatalSitbDialog";

const POLA = /^[A-Za-z0-9./-]+$/;

function cekNomor(v: string): string | null {
  const t = v.trim();
  if (!t) return "Isi No. Register SITB dulu.";
  if (t.length > 40) return "No. Register SITB terlalu panjang — maksimal 40 karakter.";
  if (!POLA.test(t)) return "No. Register SITB hanya boleh huruf, angka, titik, garis miring, atau tanda hubung — tanpa spasi.";
  return null;
}

export default function SitbKartu({
  klaim,
  kunci,
  modeContoh,
  sibukLuar,
  onKlaim,
  umumkan,
}: {
  klaim: KlaimDetailDTO;
  /** Mengapa validasi tidak bisa dijalankan di sini (izin/fitur; null = boleh). */
  kunci: string | null;
  modeContoh: boolean;
  sibukLuar: boolean;
  onKlaim: (k: KlaimDetailDTO) => void;
  umumkan: (teks: string) => void;
}) {
  const id = useId();
  const isian = useRef<HTMLInputElement>(null);
  const [nilai, setNilai] = useState("");
  const [diubah, setDiubah] = useState(false);
  const [galatIsian, setGalatIsian] = useState<string | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [dialogBatal, setDialogBatal] = useState(false);

  const { sitb } = klaim;
  if (!sitb.berlaku && !sitb.nomor) return null;

  const final = klaim.tahap === "Final" || klaim.tahap === "Terkirim";
  const bisaUbah = kunci === null && !final;
  const idHint = `${id}-hint`;
  const idGalat = `${id}-galat`;

  const validasi = async (e: FormEvent) => {
    e.preventDefault();
    if (proses || sibukLuar) return;
    const g = cekNomor(nilai);
    if (g) {
      setGalatIsian(g);
      isian.current?.focus();
      return;
    }
    setProses(true);
    setGalatIsian(null);
    setGalatUmum(null);
    try {
      const k = await validasiSitb(klaim.id, { nomorRegister: nilai.trim(), expectedVersion: klaim.version });
      onKlaim(k);
      setNilai("");
      setDiubah(false);
      toast.success("SITB tervalidasi", `No. Register ${k.sitb.nomor ?? nilai.trim()} — syarat SITB final klaim terpenuhi`);
      umumkan("No. Register SITB tervalidasi");
    } catch (err) {
      // 422 = nomor ditolak (format atau dinyatakan tidak valid oleh E-Klaim/SITB) → galat milik isian.
      if (err instanceof ApiError && err.status === 422) {
        setGalatIsian(pesanGalat(err));
        isian.current?.focus();
      } else {
        setGalatUmum(pesanGalat(err));
      }
    } finally {
      setProses(false);
    }
  };

  const status = sitb.nomor
    ? !sitb.berlaku
      ? (["slate", "Tidak diperlukan lagi"] as const)
      : (["emerald", "Tervalidasi"] as const)
    : (["amber", "Wajib sebelum final"] as const);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 px-4 py-3.5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span
            aria-hidden="true"
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              sitb.nomor ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
            )}
          >
            {sitb.nomor ? <ShieldCheck className="size-4" /> : <ClipboardCheck className="size-4" />}
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Register SITB
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {sitb.kodeTb.length > 0 ? `Diagnosa TB ${sitb.kodeTb.join(", ")}` : "Tidak ada diagnosa TB lagi"} · laporan program TB
              Kemenkes
            </p>
          </div>
          <BadgeNada tone={status[0]} titik className="w-fit">
            {status[1]}
          </BadgeNada>
        </header>

        {sitb.nomor ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-slate-50/70 px-3 py-2.5 text-[11px]">
              <dt className="text-muted-foreground">No. Register</dt>
              <dd className="font-semibold tabular-nums">{sitb.nomor}</dd>
              {(sitb.validOleh || sitb.validAt) && (
                <>
                  <dt className="text-muted-foreground">Divalidasi</dt>
                  <dd className="tabular-nums">
                    {sitb.validOleh ?? "—"}
                    {sitb.validAt ? ` · ${waktu(sitb.validAt)}` : ""}
                  </dd>
                </>
              )}
            </dl>
            {!sitb.berlaku && (
              <p className="text-xs text-foreground/80">
                Klaim tidak lagi memuat diagnosa TB. Validasi boleh dibatalkan bila nomor tadi tidak berlaku untuk episode ini.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
              {(kunci !== null || final) && (
                <span className="mr-auto text-[11px] text-muted-foreground">
                  {final ? "Klaim sudah final — buka final klaim dulu untuk mengubah validasi SITB." : kunci}
                </span>
              )}
              {bisaUbah && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => !sibukLuar && setDialogBatal(true)}
                  aria-disabled={sibukLuar || undefined}
                  className="bg-white aria-disabled:opacity-70"
                >
                  <Undo2 aria-hidden="true" />
                  Batalkan validasi
                </Button>
              )}
            </div>
          </>
        ) : bisaUbah ? (
          <form noValidate onSubmit={(e) => void validasi(e)} className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-nomor`} className="text-xs">
              No. Register SITB
            </Label>
            <p id={idHint} className="text-[11px] text-muted-foreground">
              Nomor register pasien TB di aplikasi SITB. Divalidasi ke SITB lewat E-Klaim; final klaim TB ditolak tanpa
              ini (E2066).
            </p>
            <div className="flex flex-wrap items-start gap-2">
              <Input
                ref={isian}
                id={`${id}-nomor`}
                name="nomorRegisterSitb"
                value={nilai}
                onChange={(e) => {
                  setNilai(e.target.value);
                  setDiubah(true);
                  if (galatIsian && !cekNomor(e.target.value)) setGalatIsian(null);
                }}
                onBlur={() => {
                  if (!diubah || !nilai.trim() || galatIsian) return;
                  const g = cekNomor(nilai);
                  if (!g) return;
                  setGalatIsian(g);
                  window.setTimeout(() => umumkan(`No. Register SITB: ${g}`), 500);
                }}
                required
                maxLength={60}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={galatIsian ? "true" : "false"}
                aria-describedby={galatIsian ? `${idHint} ${idGalat}` : idHint}
                className="h-8 min-w-0 flex-1 basis-48 bg-white text-sm tabular-nums sm:max-w-xs"
              />
              <Button
                type="submit"
                size="sm"
                aria-disabled={proses || sibukLuar || undefined}
                className="h-8 bg-teal-700 text-xs text-white hover:bg-teal-800 aria-disabled:cursor-wait aria-disabled:opacity-70"
              >
                {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
                {proses ? "Memvalidasi…" : "Validasi"}
              </Button>
            </div>
            {galatIsian && (
              <p id={idGalat} className="flex items-start gap-1.5 text-[11px] text-rose-700">
                <AlertCircle aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                <span>
                  <span className="sr-only">Galat: </span>
                  {galatIsian}
                </span>
              </p>
            )}
            {galatUmum && <GalatSederhana judul="Validasi SITB gagal" pesan={galatUmum} className="mt-1" />}
            {modeContoh && (
              <p className="text-[11px] text-muted-foreground">Mode data contoh: SITB tiruan menerima nomor minimal 6 digit.</p>
            )}
          </form>
        ) : (
          <p className="text-xs text-foreground/80">
            Final klaim TB ditolak tanpa No. Register SITB tervalidasi (E2066).{" "}
            <span className="text-muted-foreground">{final ? "Klaim sudah final — buka final klaim dulu." : kunci}</span>
          </p>
        )}
      </section>

      <BatalSitbDialog
        klaim={dialogBatal ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialogBatal(false)}
        onBerhasil={(k) => {
          setDialogBatal(false);
          onKlaim(k);
          toast.info("Validasi SITB dibatalkan", "Final klaim menunggu No. Register SITB divalidasi lagi");
          umumkan("Validasi SITB dibatalkan");
        }}
      />
    </Card>
  );
}
