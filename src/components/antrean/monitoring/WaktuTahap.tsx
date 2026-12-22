"use client";

// Lama tiap tahap pelayanan (median jarak antar task) — menunjukkan di mana pasien paling lama
// tertahan. Sky = menunggu, emerald = dilayani; keduanya juga tertulis di nama tahap.

import { useId } from "react";
import { Card } from "@/components/ui/card";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, Meter } from "@/components/bpjs/shared/vclaimUi";
import type { LamaTahap } from "@/lib/antrean/monitorTask";
import { fmtLama } from "./monitoringShared";

export function WaktuTahap({ tahap, tungguPoli }: { tahap: LamaTahap[]; tungguPoli: { n: number; tepat: number } }) {
  const id = useId();
  const maks = Math.max(...tahap.map((t) => t.median ?? 0));
  if (maks === 0) return null;
  const terlama = tahap.find((t) => t.median === maks);
  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Lama tiap tahap" deskripsi="Median dari jarak antar task hari ini">
          {tungguPoli.n > 0 && (
            <BadgeNada tone={tungguPoli.tepat === tungguPoli.n ? "emerald" : "amber"}>
              {tungguPoli.tepat} dari {tungguPoli.n} dilayani poli dalam 60 mnt
            </BadgeNada>
          )}
        </KepalaKartu>
        <ol className="grid grid-cols-1 gap-x-5 gap-y-3 px-4 @md:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-6">
          {tahap.map((t) => (
            <li key={t.key} className="flex min-w-0 flex-col gap-1">
              <span className="flex min-h-5 items-center gap-1.5 text-[11px] text-muted-foreground">
                {t.label}
                {t.key === terlama?.key && <BadgeNada tone="sky">Terlama</BadgeNada>}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {t.median === null ? <span className="text-xs font-normal text-muted-foreground">Belum ada data</span> : fmtLama(t.median)}
              </span>
              <Meter value={t.median ?? 0} max={maks} tone={t.jenis === "tunggu" ? "sky" : "emerald"} label={`${t.label} dibanding tahap terlama`} />
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Task {t.dari} ke {t.ke}
                {t.n > 0 && `, ${t.n} antrean`}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </Card>
  );
}
