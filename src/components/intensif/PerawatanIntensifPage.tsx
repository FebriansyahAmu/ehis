"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { BedDouble, HeartPulse, RotateCw } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { KonsultasiUntukAnda } from "@/components/konsultasi/KonsultasiUntukAnda";
import { TombolDarurat } from "@/components/shared/akses/TombolDarurat";
import { usePetaBed } from "@/components/shared/bed/usePetaBed";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { BAGIAN } from "@/lib/intensif/bagian";
import { daftarPenghuni } from "@/lib/intensif/ringkasan";
import { konfirmasiIntensif } from "@/lib/api/intensif/permintaan";
import { hitungBed } from "@/lib/ruangan/okupansi";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";
import { jamLokal } from "@/lib/time/localTime";
import { gulirKe } from "@/lib/ui/gulirKe";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { PanelKonfirmasi, type ButirKonfirmasi } from "./kriteria/PanelKonfirmasi";
import { PanelBedIntensif, PetaBedIntensif } from "./papan/BedIntensif";
import { DaftarPasien } from "./papan/DaftarPasien";
import { MenungguMasuk } from "./papan/MenungguMasuk";
import { RingkasanIntensif } from "./papan/RingkasanIntensif";
import { usePapanIntensif } from "./usePapanIntensif";

const JUMLAH_UBIN = 5;

function TanpaRuangan() {
  const bolehMenambah = useCan()("master.ruangan", "create");
  return (
    <Empty className="rounded-xl bg-white p-8 shadow-xs">
      <EmptyHeader>
        <EmptyMedia variant="icon"><BedDouble aria-hidden="true" /></EmptyMedia>
        <EmptyTitle className="text-sm">Belum ada ruangan intensif yang aktif</EmptyTitle>
        <EmptyDescription className="text-xs">
          {bolehMenambah ? "Tambahkan" : "Minta pengelola data master menambahkan"} ruangan di Unit &amp; Ruangan dengan Jenis Ruangan ICU, HCU, ICCU, NICU, PICU, atau Intensif lain, lalu isi bed-nya.
        </EmptyDescription>
      </EmptyHeader>
      {bolehMenambah && (
        <EmptyContent>
          <Button asChild size="xs"><Link href="/ehis-master/ruangan">Buka Unit &amp; Ruangan</Link></Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

function Kerangka() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {Array.from({ length: JUMLAH_UBIN }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl bg-white first:col-span-2 @2xl:first:col-span-1" />)}
      </div>
      <Skeleton className="h-44 rounded-xl bg-white" />
      <div className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-52 rounded-xl bg-white" />)}
      </div>
    </div>
  );
}

function IsiPapan({ papan: { ruangan, menunggu, perluKonfirmasi }, onBerubah }: { papan: PapanIntensifDTO; onBerubah: () => Promise<void> }) {
  const { peta, bukaPeta, onOpenChange } = usePetaBed();
  const penghuni = useMemo(() => daftarPenghuni(ruangan), [ruangan]);
  const hitungan = useMemo(() => hitungBed(ruangan.flatMap(({ bed }) => bed)), [ruangan]);

  useEffect(() => {
    if (window.location.hash === `#${BAGIAN.menunggu}`) gulirKe(BAGIAN.menunggu, { fokus: true });
  }, []);

  async function konfirmasi({ id, subjek, keputusan }: ButirKonfirmasi) {
    await konfirmasiIntensif(id);
    toast.success("Keputusan dikonfirmasi", `${subjek}: ${keputusan}`);
    await onBerubah();
  }

  return (
    <>
      <p role="status" className="sr-only">{menunggu.length > 0 && `${menunggu.length} pasien menunggu masuk`}</p>
      <RingkasanIntensif hitungan={hitungan} penghuni={penghuni} menunggu={menunggu.length} onBukaPeta={() => bukaPeta()} />
      <PanelKonfirmasi daftar={perluKonfirmasi.map((k) => ({ ...k, subjek: `${k.nama}, ${k.ruanganNama}` }))} onKonfirmasi={konfirmasi} />
      <PanelBedIntensif ruangan={ruangan} hitungan={hitungan} onBuka={(kelompok) => bukaPeta({ kelompok })} />
      <MenungguMasuk menunggu={menunggu} onBerubah={onBerubah} />
      <KonsultasiUntukAnda />
      <DaftarPasien penghuni={penghuni} ruangan={ruangan} />
      <PetaBedIntensif ruangan={ruangan} hitungan={hitungan} peta={peta} onOpenChange={onOpenChange} />
    </>
  );
}

export function PerawatanIntensifPage() {
  const { data, galat, memuat, muat } = usePapanIntensif();
  const kosong = data !== null && data.papan.ruangan.length === 0 && data.papan.menunggu.length === 0 && data.papan.perluKonfirmasi.length === 0;

  return (
    <div data-accent="teal" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
          <HeartPulse className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Perawatan Intensif</h1>
          <p className="text-xs text-muted-foreground">Bed, pasien, dan pasien yang menunggu masuk di semua ruangan intensif</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TombolDarurat />
          {data && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              Diperbarui <time dateTime={new Date(data.pada).toISOString()}>{jamLokal(new Date(data.pada))}</time>
            </span>
          )}
          <Button
            type="button"
            variant="secondary"
            size="xs"
            aria-disabled={memuat}
            onClick={() => !memuat && void muat()}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> papan perawatan intensif</span>
          </Button>
        </div>
      </header>

      <GalatMuatan sebutan="Papan perawatan intensif" adaData={data !== null} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Kerangka />}
      {kosong && <TanpaRuangan />}
      {data && !kosong && <IsiPapan papan={data.papan} onBerubah={muat} />}
    </div>
  );
}
