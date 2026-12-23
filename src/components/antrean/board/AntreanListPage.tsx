"use client";

import Link from "next/link";
import { ListChecks, MonitorPlay, MonitorSmartphone, RefreshCw, type LucideIcon } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { Halaman, KepalaHalaman } from "../shared/antreanUi";
import { useHariIni } from "../shared/useHariIni";
import { PapanLoket } from "./PapanLoket";
import { usePapanAntrean } from "./usePapanAntrean";

const LAYAR = [
  { izin: "antrean.display", href: "/ehis-antrian/display", ikon: MonitorPlay, label: "Layar display" },
  { izin: "antrean.displaypoli", href: "/ehis-antrian/display/poli", ikon: MonitorPlay, label: "Layar poliklinik" },
  { izin: "antrean.displayfarmasi", href: "/ehis-antrian/display/farmasi", ikon: MonitorPlay, label: "Layar farmasi" },
  { izin: "antrean.anjungan", href: "/ehis-antrian/apm", ikon: MonitorSmartphone, label: "Anjungan" },
];

export function AntreanListPage({ hariIniServer }: { hariIniServer: string }) {
  const can = useCan();
  const { papan, galat, memuat, muat, terima } = usePapanAntrean(useHariIni(hariIniServer), {
    lihatLoket: can("antrean.loket", "read"),
    lihatPos: can("antrean.pengaturan", "read"),
  });

  return (
    <Halaman>
      <KepalaHalaman ikon={ListChecks} judul="Antrean list" deskripsi="Loket admisi rawat jalan, antrean anjungan dan Mobile JKN hari ini">
        {LAYAR.filter(({ izin }) => can(izin, "read")).map(({ izin, ...tautan }) => (
          <TautanLayar key={izin} {...tautan} />
        ))}
        <Button variant="ghost" size="xs" onClick={() => void muat("penuh")}>
          <RefreshCw aria-hidden="true" className={cn(memuat && "motion-safe:animate-spin")} />
          Muat ulang
        </Button>
      </KepalaHalaman>
      {galat && (
        <GalatSederhana
          judul={papan ? "Antrean belum diperbarui, data di bawah mungkin tertinggal" : "Antrean belum bisa dimuat"}
          pesan={galat}
          onUlang={() => void muat("penuh")}
        />
      )}
      {papan ? <PapanLoket papan={papan} muat={muat} terima={terima} /> : !galat && <Kerangka />}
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
