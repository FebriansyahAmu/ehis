"use client";

// Sorotan utama beranda: berapa pasien yang sedang menunggu dan di mana. Satu-satunya bidang berwarna
// penuh di halaman ini, supaya mata jatuh ke sini lebih dulu.

import { useId } from "react";
import Link from "next/link";
import { ArrowRight, DoorOpen, Pill, Stethoscope, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { perTitik, type Penunggu, type TitikTunggu } from "@/lib/antrean/beranda/ringkasan";
import type { PosConfig } from "@/lib/antrean/loketAntrean";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi } from "../board/boardShared";
import { SENTUH } from "../shared/antreanUi";
import { tempatTunggu } from "./berandaUi";

const TITIK: Record<TitikTunggu, { label: string; ikon: LucideIcon }> = {
  loket: { label: "Loket", ikon: DoorOpen },
  poli: { label: "Poli", ikon: Stethoscope },
  farmasi: { label: "Farmasi", ikon: Pill },
};

export function KartuMenunggu({ daftar, daftarPos }: { daftar: readonly Penunggu[]; daftarPos: readonly PosConfig[] }) {
  const id = useId();
  const terlama = daftar[0];

  return (
    <Card className={cn(KARTU, "bg-emerald-800 text-white")}>
      <section aria-labelledby={`${id}-judul`} className="flex h-full flex-col gap-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Sedang menunggu
            </h2>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="text-5xl leading-none font-semibold tracking-tight tabular-nums">{daftar.length}</span>
              <span className="text-sm text-emerald-100">pasien</span>
            </p>
            <p className="mt-2 text-xs text-emerald-100 tabular-nums">
              {terlama ? (
                <>
                  Paling lama <span className="font-semibold text-white">{terlama.rec.nomorAntrean}</span>, {fmtDurasi(terlama.menit)} di{" "}
                  {tempatTunggu(terlama.rec, daftarPos)}
                </>
              ) : (
                "Semua pasien yang hadir sudah dilayani."
              )}
            </p>
          </div>
          <Button asChild size="xs" className={cn(SENTUH, "bg-white text-emerald-900 hover:bg-emerald-50 focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-white")}>
            <Link href="/ehis-antrian/antrean">
              Buka antrean list
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <dl className="@container mt-auto grid grid-cols-3 gap-2">
          {perTitik(daftar).map(({ titik, n, terlama: menit }) => {
            const { label, ikon: Ikon } = TITIK[titik];
            return (
              <div key={titik} className="flex min-w-0 flex-col gap-1 rounded-lg bg-white/10 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[11px] text-emerald-100">
                  <Ikon className="hidden size-3.5 shrink-0 @sm:block" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </dt>
                <dd className="text-xl leading-none font-semibold tabular-nums">{n}</dd>
                <dd className="text-[11px] text-emerald-100 tabular-nums">{menit === null ? "kosong" : `terlama ${fmtDurasi(menit)}`}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </Card>
  );
}
