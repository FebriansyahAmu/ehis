"use client";

// Kartu kepala halaman Konfigurasi (lebar penuh): status koneksi ke E-Klaim (belum lengkap · belum diuji · tersambung
// · terputus) + tombol Uji koneksi (C-A21) di kiri, empat fakta ringkas di kanan (mode server · versi E-Klaim · uji
// terakhir · batas waktu), galat uji terakhir, dan keterangan mode di kaki kartu. Uji selalu memakai konfigurasi
// TERSIMPAN — selama alamat/kunci diubah tetapi belum disimpan, tombol memakai aria-disabled + alasan lewat
// aria-describedby. Tombol disorot (teal penuh) saat koneksi perlu diuji.
// Komponen shadcn: Card · Button · Spinner.

import type { ReactNode } from "react";
import { CircleCheck, CircleDashed, PlugZap, RotateCw, TriangleAlert, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { cn } from "@/lib/ui/utils";
import { angka, waktu, waktuRelatif } from "../shared/klaimLabel";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import { BAGIAN, SOROT } from "./KepalaKartu";

const MODE: Record<KonfigurasiEklaimDTO["mode"], { tone: "sky" | "amber" | "emerald"; label: string; singkat: string; ket: string }> = {
  mock: {
    tone: "sky",
    label: "Mode tiruan",
    singkat: "Tiruan",
    ket: "ws.php ditiru server EHIS — tidak ada data yang sampai ke E-Klaim maupun BPJS.",
  },
  dev: { tone: "amber", label: "Mode uji (dev)", singkat: "Uji (dev)", ket: "Tersambung ke instance E-Klaim uji — jangan pakai data klaim produksi." },
  prod: { tone: "emerald", label: "Produksi", singkat: "Produksi", ket: "Tersambung ke server E-Klaim RS yang dipakai mengirim klaim ke BPJS." },
};

export type KeadaanKoneksi = "belum_lengkap" | "belum_diuji" | "tersambung" | "terputus";

const KEADAAN: Record<KeadaanKoneksi, { judul: string; ikon: typeof PlugZap; nada: string; badge: "amber" | "slate" | "emerald" | "rose" }> = {
  belum_lengkap: { judul: "Belum dikonfigurasi", ikon: CircleDashed, nada: "bg-amber-100 text-amber-700", badge: "amber" },
  belum_diuji: { judul: "Belum diuji", ikon: PlugZap, nada: "bg-slate-100 text-slate-600", badge: "slate" },
  tersambung: { judul: "Tersambung", ikon: CircleCheck, nada: "bg-emerald-100 text-emerald-700", badge: "emerald" },
  terputus: { judul: "Terputus", ikon: Unplug, nada: "bg-rose-100 text-rose-700", badge: "rose" },
};

export function keadaanKoneksi(d: KonfigurasiEklaimDTO): KeadaanKoneksi {
  const k = d.koneksi;
  if (k.status === "belum_dikonfigurasi") return "belum_lengkap";
  if (k.status === "terputus") return "terputus";
  return k.diperiksaAt ? "tersambung" : "belum_diuji";
}

const PENJELASAN: Record<KeadaanKoneksi, string> = {
  belum_lengkap: "Alamat ws.php dan kunci enkripsi belum lengkap — isi keduanya di bawah, simpan, lalu uji koneksi.",
  belum_diuji: "Konfigurasi tersimpan belum pernah diuji sejak terakhir diubah. Tekan Uji koneksi sebelum memproses klaim.",
  tersambung: "Server E-Klaim menjawab dengan kunci yang tersimpan. Klaim bisa dikirim, di-grouping, dan difinalkan.",
  terputus: "Uji terakhir gagal — periksa alamat, kunci, dan apakah server E-Klaim (Apache & MySQL) menyala.",
};

export default function StatusKoneksiKartu({
  data,
  menguji,
  hambatanUji,
  sorot,
  onUji,
}: {
  data: KonfigurasiEklaimDTO;
  menguji: boolean;
  /** Alasan Uji koneksi belum bisa dipakai (null = bisa). */
  hambatanUji: string | null;
  sorot: boolean;
  onUji: () => void;
}) {
  const keadaan = keadaanKoneksi(data);
  const info = KEADAAN[keadaan];
  const mode = MODE[data.mode];
  const Ikon = info.ikon;
  const bisaUji = hambatanUji === null && !menguji;
  const perluUji = bisaUji && (keadaan === "belum_diuji" || keadaan === "terputus");
  const k = data.koneksi;
  const idJudul = `${BAGIAN.koneksi}-judul`;
  const idHambatan = `${BAGIAN.koneksi}-hambatan`;

  return (
    <Card className={cn(KARTU, "overflow-hidden transition-shadow duration-300", sorot && SOROT)}>
      <section id={BAGIAN.koneksi} aria-labelledby={idJudul} className="@container">
        <div className="flex flex-col gap-4 p-4 @4xl:flex-row @4xl:items-center @4xl:gap-6">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span aria-hidden="true" className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors", info.nada)}>
              {menguji ? <Spinner className="size-5" /> : <Ikon className="size-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2
                  id={idJudul}
                  tabIndex={-1}
                  className="text-sm font-semibold decoration-teal-500 decoration-2 underline-offset-4 outline-none focus-visible:underline"
                >
                  Koneksi ke E-Klaim
                </h2>
                <BadgeNada tone={info.badge} titik>
                  {info.judul}
                </BadgeNada>
                <BadgeNada tone={mode.tone}>{mode.label}</BadgeNada>
              </div>
              <p role="status" className="mt-1 max-w-prose text-xs text-muted-foreground">
                {menguji ? "Menguji koneksi ke server E-Klaim…" : PENJELASAN[keadaan]}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <Button
                  type="button"
                  variant={perluUji ? "default" : "outline"}
                  size="xs"
                  onClick={() => bisaUji && onUji()}
                  aria-disabled={!bisaUji || undefined}
                  aria-describedby={hambatanUji ? idHambatan : undefined}
                  className={cn(
                    "aria-disabled:cursor-not-allowed aria-disabled:opacity-60",
                    perluUji ? "bg-teal-700 text-white hover:bg-teal-800" : "bg-white",
                  )}
                >
                  {menguji ? <Spinner className="size-3" /> : <RotateCw aria-hidden="true" />}
                  {menguji ? "Menguji…" : "Uji koneksi"}
                </Button>
                {hambatanUji && (
                  <p id={idHambatan} className="text-[11px] text-amber-800">
                    {hambatanUji}
                  </p>
                )}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-slate-200/70 ring-1 ring-slate-200/70 @xl:grid-cols-4 @4xl:w-xl @4xl:shrink-0">
            <Fakta label="Mode server" ket="EKLAIM_MODE">
              {mode.singkat}
            </Fakta>
            <Fakta label="Versi E-Klaim" ket={k.versiEklaim ? "dari uji terakhir" : "muncul sesudah uji"}>
              {k.versiEklaim ?? "—"}
            </Fakta>
            <Fakta label="Uji terakhir" ket={k.diperiksaAt ? waktu(k.diperiksaAt) : "sejak terakhir diubah"}>
              {k.diperiksaAt ? waktuRelatif(k.diperiksaAt) : "Belum pernah"}
            </Fakta>
            <Fakta label="Batas waktu" ket="per panggilan ws.php">
              {angka(Math.round(data.timeoutMs / 1000))} detik
            </Fakta>
          </dl>
        </div>

        {keadaan === "terputus" && data.galatKoneksi && (
          <p className="mx-4 mb-4 flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
            <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            <span className="min-w-0 wrap-break-word">
              <span className="font-semibold">Galat uji terakhir: </span>
              {data.galatKoneksi}
            </span>
          </p>
        )}

        <p className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="font-medium text-slate-700">{mode.label}. </span>
          {mode.ket} Mode diatur di server EHIS (EKLAIM_MODE), tidak bisa diubah dari halaman ini.
        </p>
      </section>
    </Card>
  );
}

function Fakta({ label, ket, children }: { label: string; ket: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 bg-white px-3 py-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold text-slate-900 tabular-nums">{children}</dd>
      <dd className="truncate text-[10px] text-muted-foreground">{ket}</dd>
    </div>
  );
}
