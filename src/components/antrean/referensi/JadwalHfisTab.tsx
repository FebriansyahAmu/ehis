"use client";

// ANT6 — Tarik jadwal dokter dari HFIS ke Master (sumber tunggal). Penarikan MENIMPA perubahan manual
// dan mengaktifkan lagi dokter cuti/nonaktif, jadi yang terdampak ditampilkan dan dikonfirmasi dulu.
// Penarikan masih simulasi (syncFromHFIS = jadwal contoh) sampai WS HFIS tersambung.

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { CheckCheck, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { KepalaKartu, KosongData, UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { akanTertimpa } from "@/lib/antrean/kapasitas";
import { syncFromHFIS, useJadwalDokter, type JadwalDokter } from "@/lib/master/jadwalDokterStore";
import { toast } from "@/lib/ui/toastStore";
import { DialogKonfirmasi, SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { cn } from "@/lib/ui/utils";

function Penanda({ d }: { d: JadwalDokter }) {
  return (
    <span className="flex flex-wrap gap-1">
      {d.sumber === "Manual" && <BadgeNada tone="sky">Jadwal diubah manual</BadgeNada>}
      {d.status !== "Aktif" && <BadgeNada tone={d.status === "Cuti" ? "amber" : "slate"}>{d.status}</BadgeNada>}
    </span>
  );
}

function waktuTarik(ms: number): { nilai: string; ket: string } {
  if (!ms) return { nilai: "Belum pernah", ket: "" };
  const d = new Date(ms);
  return {
    nilai: d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    ket: d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" }),
  };
}

export function JadwalHfisTab() {
  const id = useId();
  const jadwal = useJadwalDokter();
  const [menarik, setMenarik] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const berbeda = akanTertimpa(jadwal);
  const terakhir = waktuTarik(jadwal.reduce((m, d) => Math.max(m, d.syncedAt ?? 0), 0));
  const slot = jadwal.reduce((n, d) => n + d.slots.length, 0);

  function tarik() {
    setMenarik(true);
    timer.current = window.setTimeout(() => {
      syncFromHFIS();
      setMenarik(false);
      toast.success("Jadwal dokter diperbarui", "Master Jadwal Dokter kini sama dengan HFIS.");
    }, 1100);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className={KARTU}>
        <section aria-labelledby={`${id}-tarik`} aria-busy={menarik} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={`${id}-tarik`} judul="Tarik jadwal dari HFIS" deskripsi="Mengisi Master Jadwal Dokter, yang dipakai Antrean dan Rawat Jalan">
            <BadgeNada tone="slate">Penarikan simulasi</BadgeNada>
            <Button
              size="xs"
              className={cn(SENTUH, TOMBOL_UTAMA, "aria-disabled:opacity-60")}
              aria-disabled={menarik}
              onClick={() => {
                if (menarik) return;
                if (berbeda.length > 0) setKonfirmasi(true);
                else tarik();
              }}
            >
              {menarik ? <Spinner aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
              {menarik ? "Menarik jadwal" : "Tarik jadwal"}
            </Button>
          </KepalaKartu>
          <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
            <UbinAngka label="Terakhir ditarik" nilai={terakhir.nilai} ket={terakhir.ket} />
            <UbinAngka label="Dokter" nilai={jadwal.length} />
            <UbinAngka label="Sesi praktik sepekan" nilai={slot} />
            <UbinAngka label="Berbeda dari HFIS" nilai={berbeda.length} nada={berbeda.length > 0 ? "amber" : undefined} ket={berbeda.length > 0 ? "tertimpa bila ditarik ulang" : "tidak ada"} />
          </dl>
        </section>
      </Card>

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-beda`} className="flex flex-col gap-2 py-4">
          <KepalaKartu judulId={`${id}-beda`} judul="Berbeda dari HFIS" deskripsi="Jadwal yang diubah di Master, dan dokter yang sedang cuti atau nonaktif">
            <Button asChild variant="ghost" size="xs">
              <Link href="/ehis-master/jadwal-dokter">
                Buka Master
                <ExternalLink aria-hidden="true" />
              </Link>
            </Button>
          </KepalaKartu>
          {berbeda.length === 0 ? (
            <KosongData ikon={CheckCheck} judul="Semua jadwal sama dengan HFIS" deskripsi="Perubahan yang dibuat di Master akan tampil di sini." />
          ) : (
            <ul className="flex flex-col px-4">
              {berbeda.map((d) => (
                <li key={d.dokterKode} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-100 py-2.5 text-xs last:border-0">
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="block font-medium">{d.dokterNama}</span>
                    <span className="block text-[11px] text-muted-foreground tabular-nums">
                      {d.poliNama}, {d.slots.length} hari praktik
                    </span>
                  </span>
                  <Penanda d={d} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </Card>

      <DialogKonfirmasi
        open={konfirmasi}
        onOpenChange={setKonfirmasi}
        judul={`Timpa jadwal ${berbeda.length} dokter?`}
        deskripsi="Perubahan manual akan hilang, dan dokter yang cuti atau nonaktif kembali aktif menerima antrean."
        aksi="Timpa dengan HFIS"
        bahaya
        onSetuju={tarik}
      >
        <ul className="relative flex max-h-48 flex-col gap-1.5 overflow-y-auto rounded-lg bg-slate-50 p-3">
          {berbeda.map((d) => (
            <li key={d.dokterKode} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
              <span className="font-medium">{d.dokterNama}</span>
              <Penanda d={d} />
            </li>
          ))}
        </ul>
      </DialogKonfirmasi>
    </div>
  );
}
