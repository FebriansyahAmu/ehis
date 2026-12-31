"use client";

// Panel "Triase menunggu pendaftaran" (tab Order masuk) — pasien yang sudah ditriase di IGD tetapi
// belum didaftarkan loket (triase pra-pendaftaran, 24 jam terakhir). Urut prioritas triase lalu
// terlama. Aksi "Daftarkan" membuka Pendaftaran: pasien ber-No. RM → dasbor pasien; pasien baru →
// daftar pasien dengan dialog Pasien Baru berisi nama. Di Daftar Kunjungan → Detail IGD, triase ini
// dipilih agar tersambung ke kunjungan. Menunggu ≥ 15 menit disorot amber.
// Komponen shadcn: Card-like section · Button (asChild Link).

import Link from "next/link";
import { ClipboardCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TriasePraDTO } from "@/lib/api/triase";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { fmtDurasi, menitSejak } from "@/lib/time/durasi";
import { fmtJam, type TriaseKode } from "./igdLanding";
import { TriaseLencana } from "./igdUi";

const TUNGGU_MENIT = 15;

function tautanDaftar(t: TriasePraDTO): string {
  if (t.pasienId) return `/ehis-registration/pasien/${t.pasienId}`;
  return `/ehis-registration/pasien?baru=1&nama=${encodeURIComponent(t.namaPasien)}`;
}

export function TriaseBelumDaftar({
  items, now, galat,
}: {
  items: readonly TriasePraDTO[];
  now: number;
  galat: string | null;
}) {
  if (items.length === 0 && !galat) return null;
  return (
    <section aria-labelledby="pra-judul" className="@container rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
          <ClipboardCheck className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h2 id="pra-judul" className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            Triase menunggu pendaftaran
            <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800 tabular-nums">{items.length}</span>
          </h2>
          <p className="text-[11px] text-slate-500">
            Sudah ditriase, belum terdaftar. Saat mendaftarkan, pilih triasenya di Daftar Kunjungan → Detail IGD.
          </p>
        </div>
      </div>

      {galat && <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">Daftar triase gagal dimuat: {galat}</p>}

      {items.length > 0 && (
        <ul className="mt-2.5 grid gap-1.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {items.map((t) => {
            const menit = menitSejak(t.waktuTriase, now);
            const lama = menit >= TUNGGU_MENIT;
            const p1 = t.triageLevel === "P1";
            return (
              <li
                key={t.id}
                className={cn(
                  "flex items-start gap-2.5 rounded-lg p-2.5 ring-1 ring-inset",
                  p1 ? "bg-rose-50/60 ring-rose-200" : "bg-slate-50/60 ring-slate-200",
                )}
              >
                <TriaseLencana triase={t.triageLevel as TriaseKode} ringkas />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900">{t.namaPasien}</p>
                  <p className="truncate text-[11px] text-slate-500 tabular-nums">
                    {t.noRM ?? <span className="text-amber-800">Belum punya No. RM</span>} · {t.keluhanUtama}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Ditriase <time dateTime={t.waktuTriase}>{fmtJam(t.waktuTriase)}</time>
                    {" · "}
                    <span className={cn(lama && "font-medium text-amber-800")}>{fmtDurasi(menit)} lalu</span>
                    {" · "}{t.perawatTriase}
                  </p>
                </div>
                <Button asChild variant="outline" size="xs" className={cn("shrink-0 bg-white", SENTUH)}>
                  <Link href={tautanDaftar(t)}>
                    <UserPlus aria-hidden="true" /> Daftarkan<span className="sr-only"> {t.namaPasien}</span>
                  </Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
