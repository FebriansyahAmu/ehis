"use client";

// Beranda modul Antrean: siapa yang sedang menunggu, apa yang perlu ditindaklanjuti, lalu alur, poli,
// dan loket hari ini. Reaktif dari store antrean, loket, pos, dan jadwal dokter; lama tunggu berdetak
// tiap 30 detik. Data masih contoh di peramban (belum ada backend antrean).

import { useEffect } from "react";
import Link from "next/link";
import { ExternalLink, LayoutGrid, MonitorPlay, MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { useSkeletonDelay } from "@/components/master/shared";
import { buildSeedAntrean } from "@/lib/antrean/antreanSeed";
import { seedAntrean, useAntreanStore } from "@/lib/antrean/antreanStore";
import { alurPasien, antreanHariIni, jumlahSumber, loketHariIni, penunggu, perluPerhatian, poliHariIni } from "@/lib/antrean/beranda/ringkasan";
import { useLoketStore } from "@/lib/antrean/loketStore";
import { ringkasMonitor, tungguSampaiPoli } from "@/lib/antrean/monitorTask";
import { usePosStore } from "@/lib/antrean/posStore";
import { useJadwalDokter } from "@/lib/master/jadwalDokterStore";
import { cn } from "@/lib/ui/utils";
import { useSekarang } from "../board/boardShared";
import { Halaman, KepalaHalaman, SENTUH } from "../shared/antreanUi";
import { KartuAlur } from "./KartuAlur";
import { KartuLoket } from "./KartuLoket";
import { KartuMenunggu } from "./KartuMenunggu";
import { KartuPerhatian } from "./KartuPerhatian";
import { KartuPoli } from "./KartuPoli";
import { MenuAntrean } from "./MenuAntrean";

// Kolom mengikuti lebar isi halaman, bukan lebar layar: sidebar bisa dilipat.
const BARIS_ATAS = "grid gap-4 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]";
const BARIS_BAWAH = "grid items-start gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";

export default function AntrianBerandaPage() {
  const { byKode } = useAntreanStore();
  const { session, panggilan } = useLoketStore();
  const daftarPos = usePosStore();
  const jadwal = useJadwalDokter();
  const loaded = useSkeletonDelay(500);
  const sekarang = useSekarang();

  // Data contoh hanya mengisi store yang kosong; nomor dari anjungan tidak tertimpa.
  useEffect(() => {
    seedAntrean(buildSeedAntrean());
  }, []);

  if (!loaded) return <Kerangka />;

  const kini = new Date(sekarang);
  const list = antreanHariIni(byKode, kini);
  const menunggu = penunggu(list, sekarang);
  const poli = poliHariIni(list, jadwal, kini);
  const { kepatuhan } = ringkasMonitor(list);
  const loket = daftarPos.flatMap((p) => p.loket);
  const tanggal = kini.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <Halaman>
      <KepalaHalaman ikon={LayoutGrid} judul="Beranda antrean" deskripsi={`Rawat jalan, ${tanggal}`}>
        <BadgeNada tone="slate">Data contoh</BadgeNada>
        <Button asChild variant="secondary" size="xs" className={cn(SENTUH, "bg-white shadow-xs")}>
          <Link href="/ehis-antrian/display" target="_blank" rel="noopener">
            <MonitorPlay aria-hidden="true" />
            Layar display
            <span className="sr-only"> (tab baru)</span>
          </Link>
        </Button>
        <Button asChild size="xs" className={SENTUH}>
          <Link href="/ehis-antrian/apm" target="_blank" rel="noopener">
            <MonitorSmartphone aria-hidden="true" />
            Buka anjungan
            <ExternalLink aria-hidden="true" className="opacity-80" />
            <span className="sr-only"> (tab baru)</span>
          </Link>
        </Button>
      </KepalaHalaman>

      <div className="@container flex flex-col gap-4">
        <div className={BARIS_ATAS}>
          <KartuMenunggu daftar={menunggu} daftarPos={daftarPos} />
          <KartuPerhatian daftar={perluPerhatian({ list, daftarPos, panggilan, sekarang })} daftarPos={daftarPos} />
        </div>
        <KartuAlur alur={alurPasien(list)} sumber={jumlahSumber(list)} tungguPoli={tungguSampaiPoli(list)} />
        <div className={BARIS_BAWAH}>
          <KartuPoli daftar={poli} />
          <KartuLoket data={loketHariIni(list, daftarPos, panggilan, sekarang)} sesi={session} />
        </div>
        <MenuAntrean
          info={{
            "/ehis-antrian/monitoring": kepatuhan === null ? undefined : `${kepatuhan}% task terkirim ke BPJS`,
            "/ehis-antrian/pengaturan": `${loket.filter((l) => !l.tutup).length} dari ${loket.length} loket menerima nomor`,
          }}
        />
      </div>
    </Halaman>
  );
}

function Kerangka() {
  return (
    <div aria-busy="true" aria-label="Memuat beranda antrean" className="flex flex-col gap-4 p-4 sm:p-5">
      <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
      <div className="@container flex flex-col gap-4">
        <div className={BARIS_ATAS}>
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
        <Skeleton className="h-52 rounded-xl" />
        <div className={BARIS_BAWAH}>
          <Skeleton className="h-110 rounded-xl" />
          <Skeleton className="h-110 rounded-xl" />
        </div>
        <Skeleton className="h-28 rounded-xl" />
      </div>
    </div>
  );
}
