"use client";

// Kartu "Siap dibayar" Beranda Billing: kunjungan bertagihan yang belum lunas, sisa terbesar
// dulu, disaring Semua · Umum · Penjamin. Tiap baris: nama pasien = tautan ke rincian tagihan
// yang DIREGANGKAN (::after) menutup baris, sehingga seluruh baris bisa diklik; tombol "Bayar"
// (hanya Umum, izin billing.kasir:create) diangkat di atas lapisan itu sebagai kontrol terpisah.
// Tagihan penjamin tidak diberi tombol bayar — sisanya ditagihkan lewat klaim.
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Skeleton · Empty (KosongData).

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, GalatSederhana, KARTU, Meter, SegmenFilter } from "./berandaUi";
import { KELAS_CFG, UNIT_CFG } from "@/components/billing/tagihan/tagihanShared";
import { cn } from "@/lib/ui/utils";
import {
  PENJAMIN_TIPE_CFG,
  cocokPenjamin,
  hrefBayar,
  hrefTagihan,
  inisial,
  rp,
  rpRingkas,
  type PasienSiapBayarEntry,
  type SaringPenjamin,
} from "./berandaBillingShared";

const BATAS = 8;

function Kerangka() {
  return (
    <ul className="flex flex-col gap-1 px-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-2.5 w-56" />
          </div>
          <Skeleton className="h-4 w-20" />
        </li>
      ))}
    </ul>
  );
}

export default function KartuSiapBayar({
  siap,
  entries,
  galat,
  bolehBayar,
  onUlang,
}: {
  siap: boolean;
  entries: PasienSiapBayarEntry[];
  galat: string | null;
  bolehBayar: boolean;
  onUlang: () => void;
}) {
  const id = useId();
  const [saring, setSaring] = useState<SaringPenjamin>("semua");

  const jumlah = {
    semua: entries.length,
    umum: entries.filter((e) => e.row.penjamin.tipe === "umum").length,
  };
  const opsi = [
    { value: "semua", label: "Semua", jumlah: jumlah.semua },
    { value: "umum", label: "Umum", jumlah: jumlah.umum },
    { value: "penjamin", label: "Penjamin", jumlah: jumlah.semua - jumlah.umum },
  ] as const;

  const tersaring = entries.filter((e) => cocokPenjamin(e.row.penjamin.tipe, saring));
  const tampil = tersaring.slice(0, BATAS);
  const totalSisa = tersaring.reduce((a, e) => a + e.sisaNominal, 0);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Siap dibayar"
          deskripsi={
            siap && !galat && tersaring.length > 0
              ? `${tersaring.length} kunjungan belum lunas · sisa ${rp(totalSisa)}`
              : "Tagihan yang belum lunas, sisa terbesar dulu"
          }
        >
          {siap && !galat && entries.length > 0 && (
            <SegmenFilter label="Saring jenis penjamin" opsi={opsi} value={saring} onChange={setSaring} />
          )}
        </KepalaKartu>

        {!siap ? (
          <Kerangka />
        ) : galat ? (
          <div className="px-4">
            <GalatSederhana judul="Tagihan gagal dimuat" pesan={galat} onUlang={onUlang} />
          </div>
        ) : entries.length === 0 ? (
          <KosongData ikon={CircleCheck} judul="Tidak ada tagihan tertunggak" deskripsi="Semua tagihan kunjungan yang sudah bertarif telah lunas." />
        ) : tampil.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            Tidak ada tagihan {saring === "umum" ? "pasien umum" : "penjamin"} yang tertunggak.
          </p>
        ) : (
          <ul className="flex flex-col px-2">
            {tampil.map((e) => (
              <BarisSiapBayar key={e.row.id} entry={e} bolehBayar={bolehBayar} />
            ))}
          </ul>
        )}

        {siap && !galat && (
          <div className="-mb-1 flex flex-wrap items-center justify-between gap-2 px-3">
            <p className="px-1 text-[11px] text-muted-foreground tabular-nums">
              {tersaring.length > BATAS ? `Menampilkan ${BATAS} dari ${tersaring.length}` : null}
            </p>
            <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
              <Link href="/ehis-billing/tagihan">
                Buka worklist tagihan
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </Card>
  );
}

function BarisSiapBayar({ entry, bolehBayar }: { entry: PasienSiapBayarEntry; bolehBayar: boolean }) {
  const { row, sisaNominal } = entry;
  const penjamin = PENJAMIN_TIPE_CFG[row.penjamin.tipe];
  const umum = row.penjamin.tipe === "umum";
  const unit = UNIT_CFG[row.unit]?.label ?? row.unit;
  const kelas = row.kelas !== "RJ" ? KELAS_CFG[row.kelas]?.label : null;
  const persenDibayar = row.total > 0 ? Math.round((row.dibayar / row.total) * 100) : 0;

  return (
    <li
      className={cn(
        "group relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50",
        "has-[a[data-regang]:focus-visible]:outline-2 has-[a[data-regang]:focus-visible]:outline-offset-1 has-[a[data-regang]:focus-visible]:outline-emerald-600",
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 transition-colors group-hover:bg-white"
      >
        {inisial(row.pasien.nama)}
      </span>

      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex min-w-0 items-baseline gap-2">
          <Link
            href={hrefTagihan(row.id)}
            data-regang=""
            className="truncate text-xs font-semibold outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {row.pasien.nama}
          </Link>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{row.pasien.noRM}</span>
        </p>
        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted-foreground">
          <BadgeNada tone={penjamin.tone}>{penjamin.label}</BadgeNada>
          <span className="truncate">
            {unit}
            {kelas && ` · ${kelas}`}
            <span className="tabular-nums"> · {row.noKunjungan}</span>
          </span>
        </p>
        <Meter
          value={row.dibayar}
          max={Math.max(row.total, 1)}
          tone="emerald"
          label={`Sudah dibayar ${persenDibayar}% dari ${rp(row.total)}`}
          className="mt-0.5 max-w-60"
        />
      </div>

      <div className="flex flex-col items-end gap-1">
        <p className="text-right leading-tight">
          <span className="block text-xs font-semibold text-rose-800 tabular-nums">{rpRingkas(sisaNominal)}</span>
          <span className="block text-[10.5px] text-muted-foreground tabular-nums">dari {rpRingkas(row.total)}</span>
        </p>
        {umum && bolehBayar && (
          <Button asChild size="xs" className="relative z-10">
            <Link href={hrefBayar(row.id)}>
              <Wallet aria-hidden="true" />
              Bayar<span className="sr-only"> tagihan {row.pasien.nama}</span>
            </Link>
          </Button>
        )}
      </div>
    </li>
  );
}
