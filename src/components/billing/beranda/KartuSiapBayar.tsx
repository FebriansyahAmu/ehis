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
import type { BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import { cn } from "@/lib/ui/utils";
import { LABEL_PENJAMIN, NADA_PENJAMIN, hrefBayar, hrefTagihan, penjaminTagihan, tempatRawat } from "../tagihan/petaTagihan";
import { inisial, rp, rpRingkas, setidaknya } from "./berandaBillingShared";
import { PER_KARTU, siapDibayar, type SaringSiap, type TagihanBeranda } from "./tagihanBeranda";

const HREF_BELUM_LUNAS: Record<SaringSiap, string> = {
  semua: "/ehis-billing/tagihan?status=belum-lunas",
  umum: "/ehis-billing/tagihan?status=belum-lunas&penjamin=umum",
  penjamin: "/ehis-billing/tagihan?status=belum-lunas&penjamin=penjamin",
};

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
  tagihan,
  galat,
  bolehBayar,
  onUlang,
}: {
  siap: boolean;
  tagihan: TagihanBeranda | null;
  galat: string | null;
  bolehBayar: boolean;
  onUlang: () => void;
}) {
  const id = useId();
  const [saring, setSaring] = useState<SaringSiap>("semua");
  const kelompok = tagihan && siapDibayar(tagihan);
  const terpilih = kelompok?.[saring];
  const jumlah = terpilih ? setidaknya(String(terpilih.angka.jumlah), terpilih.terpotong) : "";

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Siap dibayar"
          deskripsi={
            terpilih && terpilih.angka.jumlah > 0
              ? `${jumlah} kunjungan belum lunas · sisa ${setidaknya(rp(terpilih.angka.sisa), terpilih.terpotong)}`
              : "Tagihan yang belum lunas, sisa terbesar dulu"
          }
        >
          {kelompok && kelompok.semua.angka.jumlah > 0 && (
            <SegmenFilter
              label="Saring jenis penjamin"
              opsi={[
                { value: "semua", label: "Semua", jumlah: kelompok.semua.angka.jumlah },
                { value: "umum", label: "Umum", jumlah: kelompok.umum.angka.jumlah },
                { value: "penjamin", label: "Penjamin", jumlah: kelompok.penjamin.angka.jumlah },
              ]}
              value={saring}
              onChange={setSaring}
            />
          )}
        </KepalaKartu>

        {!siap ? (
          <Kerangka />
        ) : galat || !kelompok || !terpilih ? (
          <div className="px-4">
            <GalatSederhana judul="Tagihan gagal dimuat" pesan={galat ?? "Data tagihan belum diterima"} onUlang={onUlang} />
          </div>
        ) : kelompok.semua.baris.length === 0 ? (
          <KosongData ikon={CircleCheck} judul="Tidak ada tagihan tertunggak" deskripsi="Semua tagihan kunjungan yang sudah bertarif telah lunas." />
        ) : terpilih.baris.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            Tidak ada tagihan {saring === "umum" ? "pasien umum" : "penjamin"} yang tertunggak.
          </p>
        ) : (
          <ul className="flex flex-col px-2">
            {terpilih.baris.map((baris) => (
              <BarisSiapBayar key={baris.kunjunganId} baris={baris} bolehBayar={bolehBayar} />
            ))}
          </ul>
        )}

        {terpilih && (
          <div className="-mb-1 flex flex-wrap items-center justify-between gap-2 px-3">
            <p className="px-1 text-[11px] text-muted-foreground tabular-nums">
              {terpilih.angka.jumlah > PER_KARTU ? `Menampilkan ${PER_KARTU} dari ${jumlah}` : null}
            </p>
            <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
              <Link href={HREF_BELUM_LUNAS[saring]}>
                Buka daftar tagihan
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </Card>
  );
}

function BarisSiapBayar({ baris, bolehBayar }: { baris: BillingKunjunganRowDTO; bolehBayar: boolean }) {
  const { kunjunganId, pasien, total, dibayar, sisa } = baris;
  const { tipe } = penjaminTagihan(baris.penjaminTipe);
  const persenDibayar = total > 0 ? Math.round((dibayar / total) * 100) : 0;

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
        {inisial(pasien.nama)}
      </span>

      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex min-w-0 items-baseline gap-2">
          <Link
            href={hrefTagihan(kunjunganId)}
            data-regang=""
            className="truncate text-xs font-semibold outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {pasien.nama}
          </Link>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{pasien.noRM}</span>
        </p>
        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted-foreground">
          <BadgeNada tone={NADA_PENJAMIN[tipe]}>{LABEL_PENJAMIN[tipe]}</BadgeNada>
          <span className="truncate">
            {tempatRawat(baris)}
            <span className="tabular-nums"> · {baris.noKunjungan}</span>
          </span>
        </p>
        <Meter
          value={dibayar}
          max={Math.max(total, 1)}
          tone="emerald"
          label={`Sudah dibayar ${persenDibayar}% dari ${rp(total)}`}
          className="mt-0.5 max-w-60"
        />
      </div>

      <div className="flex flex-col items-end gap-1">
        <p className="text-right leading-tight">
          <span className="block text-xs font-semibold text-rose-800 tabular-nums">{rpRingkas(sisa)}</span>
          <span className="block text-[10.5px] text-muted-foreground tabular-nums">dari {rpRingkas(total)}</span>
        </p>
        {tipe === "umum" && bolehBayar && (
          <Button asChild size="xs" className="relative z-10">
            <Link href={hrefBayar(kunjunganId)}>
              <Wallet aria-hidden="true" />
              Bayar<span className="sr-only"> tagihan {pasien.nama}</span>
            </Link>
          </Button>
        )}
      </div>
    </li>
  );
}
