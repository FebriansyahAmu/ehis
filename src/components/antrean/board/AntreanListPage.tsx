"use client";

import Link from "next/link";
import { ListChecks, RefreshCw, type LucideIcon } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { batasBooking } from "@/lib/kunjungan/mendatang";
import { cn } from "@/lib/ui/utils";
import { Catatan, Halaman, KepalaHalaman, SENTUH } from "../shared/antreanUi";
import { LAYAR_ANTREAN } from "../shared/layarAntrean";
import { PilihHari } from "../shared/PilihHari";
import { useHariIni } from "../shared/useHariIni";
import { useTanggalUrl } from "../shared/useTanggalUrl";
import { PapanLoket } from "./PapanLoket";
import { hariPapan } from "./boardShared";
import { usePapanAntrean } from "./usePapanAntrean";

const JEDA_HARI_LAIN_MS = 60_000;

export function AntreanListPage({ hariIniServer }: { hariIniServer: string }) {
  const can = useCan();
  const hariIni = useHariIni(hariIniServer);
  const maks = batasBooking(hariIni);
  const [tanggal, setTanggal] = useTanggalUrl(hariIni, maks);
  const hari = hariPapan(tanggal, hariIni);
  const { papan, galat, memuat, muat, terima } = usePapanAntrean(
    tanggal,
    {
      lihatLoket: hari.ini && can("antrean.loket", "read"),
      lihatPos: hari.ini && can("antrean.pengaturan", "read"),
    },
    hari.ini ? undefined : JEDA_HARI_LAIN_MS,
  );

  return (
    <Halaman>
      <KepalaHalaman
        ikon={ListChecks}
        judul="Antrean list"
        deskripsi={`Loket admisi rawat jalan, antrean anjungan dan Mobile JKN ${hari.sebutan}`}
      >
        <PilihHari tanggal={tanggal} hariIni={hariIni} maks={maks} onPilih={setTanggal} />
        {LAYAR_ANTREAN.filter(({ izin }) => can(izin, "read")).map(({ izin, ...tautan }) => (
          <TautanLayar key={izin} {...tautan} />
        ))}
        <Button variant="ghost" size="xs" className={SENTUH} onClick={() => void muat("penuh")}>
          <RefreshCw aria-hidden="true" className={cn(memuat && "motion-safe:animate-spin")} />
          Muat ulang
        </Button>
      </KepalaHalaman>
      {!hari.ini && (
        <Catatan>
          Antrean {hari.sebutan} hanya untuk dilihat. Pasien yang sudah punya kunjungan diubah atau dibatalkan lewat Buka
          kunjungan.
        </Catatan>
      )}
      {galat && (
        <GalatSederhana
          judul={papan ? "Antrean belum diperbarui, data di bawah mungkin tertinggal" : "Antrean belum bisa dimuat"}
          pesan={galat}
          onUlang={() => void muat("penuh")}
        />
      )}
      {papan ? <PapanLoket papan={papan} hari={hari} muat={muat} terima={terima} /> : !galat && <Kerangka />}
    </Halaman>
  );
}

function TautanLayar({ href, ikon: Ikon, label }: { href: string; ikon: LucideIcon; label: string }) {
  return (
    <Button asChild variant="ghost" size="xs">
      <Link href={href} target="_blank" rel="noopener">
        <Ikon aria-hidden="true" />
        {label}
        <span className="sr-only"> (tab baru)</span>
      </Link>
    </Button>
  );
}

function Kerangka() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Memuat antrean</span>
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
