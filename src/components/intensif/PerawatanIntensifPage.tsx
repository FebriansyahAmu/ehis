"use client";

import Link from "next/link";
import { ArrowRightFromLine, BedDouble, Clock, HeartPulse, Inbox, RotateCw, Wind } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { UbinRingkasan, type IsiUbin } from "@/components/shared/landing/UbinRingkasan";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { gantiParamUrl, useParamUrl, useTabUrl } from "@/hooks/useParamUrl";
import { hitungBed, hitungPasien, SARINGAN_INTENSIF, type SaringanIntensif } from "@/lib/intensif/ringkasan";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { MenungguMasuk } from "./papan/MenungguMasuk";
import { PapanBed } from "./papan/PapanBed";
import { usePapanIntensif } from "./usePapanIntensif";

const TAB = ["papan", "menunggu"] as const;
const GAYA_TAB = "flex-none px-2.5 text-xs after:bg-primary data-[state=active]:text-primary group-data-[orientation=horizontal]/tabs:after:bottom-0";
const JUMLAH_UBIN = 5;

const sebutPasien = (jumlah: number, kosong: string): string => (jumlah > 0 ? "Tampilkan pasiennya" : kosong);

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
        {Array.from({ length: JUMLAH_UBIN }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl bg-white" />)}
      </div>
      <div className="grid grid-cols-1 gap-2.5 @xl:grid-cols-2 @4xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-52 rounded-xl bg-white" />)}
      </div>
    </div>
  );
}

function IsiPapan({ papan: { ruangan, menunggu }, onBerubah }: { papan: PapanIntensifDTO; onBerubah: () => void }) {
  const [tab, setTab] = useTabUrl(TAB);
  const [tersimpan] = useParamUrl("saring");
  const saringan = SARINGAN_INTENSIF.find((s) => s === tersimpan) ?? null;
  const { terisi, dipesan, total } = hitungBed(ruangan);
  const jumlah = hitungPasien(ruangan);

  const saring = (pilihan: SaringanIntensif | null) => gantiParamUrl({ tab: null, saring: pilihan });
  const ubinSaringan = (pilihan: SaringanIntensif): Pick<IsiUbin, "nilai" | "dipilih" | "onPilih"> => {
    const dipilih = tab === "papan" && saringan === pilihan;
    return { nilai: jumlah[pilihan], dipilih, onPilih: () => saring(dipilih ? null : pilihan) };
  };

  const ubin: IsiUbin[] = [
    {
      label: "Bed terisi",
      ikon: BedDouble,
      nilai: <>{terisi}<span className="text-sm font-medium text-slate-500"> dari {total}</span></>,
      ket: dipesan > 0 ? `${dipesan} bed dipesan` : `${total - terisi} bed kosong`,
      dipilih: tab === "papan" && saringan === null,
      onPilih: () => saring(null),
    },
    {
      label: "Menunggu masuk",
      ikon: Inbox,
      nilai: menunggu.length,
      ket: menunggu.length > 0 ? "Perlu diterima" : "Tidak ada pasien baru",
      perhatian: menunggu.length > 0,
      dipilih: tab === "menunggu",
      onPilih: () => setTab("menunggu"),
    },
    { label: "Memakai ventilator", ikon: Wind, ket: sebutPasien(jumlah.ventilator, "Tidak ada"), ...ubinSaringan("ventilator") },
    {
      label: "Pantauan terlambat",
      ikon: Clock,
      ket: sebutPasien(jumlah.terlambat, "Semua tepat waktu"),
      perhatian: jumlah.terlambat > 0,
      ...ubinSaringan("terlambat"),
    },
    { label: "Siap keluar", ikon: ArrowRightFromLine, ket: sebutPasien(jumlah.keluar, "Belum ada"), ...ubinSaringan("keluar") },
  ];

  return (
    <>
      <p role="status" className="sr-only">{menunggu.length > 0 && `${menunggu.length} pasien menunggu masuk`}</p>
      <section aria-label="Ringkasan perawatan intensif">
        <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
          {ubin.map((u) => <li key={u.label} className="first:col-span-2 @2xl:first:col-span-1"><UbinRingkasan {...u} /></li>)}
        </ul>
      </section>
      <Tabs value={tab} onValueChange={setTab} className="gap-3">
        <TabsList variant="line" aria-label="Bagian perawatan intensif" className="h-9 w-full justify-start overflow-x-auto border-b border-slate-200 p-0">
          <TabsTrigger value="papan" className={GAYA_TAB}><BedDouble aria-hidden="true" className="size-3.5" />Papan bed</TabsTrigger>
          <TabsTrigger value="menunggu" className={GAYA_TAB}>
            <Inbox aria-hidden="true" className="size-3.5" />Menunggu masuk
            {menunggu.length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-100 px-1 text-[10px] font-semibold text-amber-900 tabular-nums">
                {menunggu.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="papan"><PapanBed ruangan={ruangan} saringan={saringan} onHapusSaringan={() => saring(null)} /></TabsContent>
        <TabsContent value="menunggu"><MenungguMasuk menunggu={menunggu} onBerubah={onBerubah} /></TabsContent>
      </Tabs>
    </>
  );
}

export function PerawatanIntensifPage() {
  const { data, galat, memuat, muat } = usePapanIntensif();
  const kosong = data !== null && data.papan.ruangan.length === 0 && data.papan.menunggu.length === 0;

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
      {data && !kosong && <IsiPapan papan={data.papan} onBerubah={() => void muat()} />}
    </div>
  );
}
