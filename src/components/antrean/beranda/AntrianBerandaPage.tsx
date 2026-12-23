"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { LayoutGrid, MonitorPlay, MonitorSmartphone, RefreshCw } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { useMuat } from "@/hooks/useMuat";
import { listJadwalAntrean } from "@/lib/api/antrean/jadwal";
import { cn } from "@/lib/ui/utils";
import { usePapanAntrean } from "../board/usePapanAntrean";
import { Halaman, KepalaHalaman, SENTUH } from "../shared/antreanUi";
import { useHariIni } from "../shared/useHariIni";
import { MenuAntrean } from "./MenuAntrean";
import { BARIS_ATAS, BARIS_BAWAH, DUA_KOLOM, RingkasanHariIni } from "./RingkasanHariIni";

const JEDA_MS = 30_000;
const LAYAR = [
  { href: "/ehis-antrian/display", label: "Layar display", izin: "antrean.display" },
  { href: "/ehis-antrian/display/poli", label: "Layar poliklinik", izin: "antrean.displaypoli" },
  { href: "/ehis-antrian/display/farmasi", label: "Layar farmasi", izin: "antrean.displayfarmasi" },
];

export default function AntrianBerandaPage({ hariIniServer }: { hariIniServer: string }) {
  const { can, loading } = useSession();
  const hariIni = useHariIni(hariIniServer);

  if (!loading && can("antrean.antrean", "read")) return <BerandaPetugas hariIni={hariIni} />;
  return (
    <Halaman>
      <KepalaBeranda hariIni={hariIni} />
      {loading ? <Kerangka /> : <MenuAntrean />}
    </Halaman>
  );
}

function BerandaPetugas({ hariIni }: { hariIni: string }) {
  const can = useCan();
  const izin = {
    loket: can("antrean.loket", "read"),
    pengaturan: can("antrean.pengaturan", "read"),
    kiriman: can("antrean.monitoring", "read"),
  };
  const { papan, galat, memuat, muat } = usePapanAntrean(
    hariIni,
    { lihatLoket: izin.loket, lihatPos: izin.pengaturan },
    JEDA_MS,
  );
  const jadwal = useMuat(listJadwalAntrean);
  const siap = papan !== null && (jadwal.data !== null || jadwal.galat !== null);

  function muatSemua() {
    void muat("penuh");
    void jadwal.muat();
  }

  return (
    <Halaman>
      <KepalaBeranda hariIni={hariIni}>
        <Button variant="ghost" size="xs" className={SENTUH} onClick={muatSemua}>
          <RefreshCw aria-hidden="true" className={cn((memuat || jadwal.memuat) && "motion-safe:animate-spin")} />
          Muat ulang
        </Button>
      </KepalaBeranda>
      {galat && (
        <GalatSederhana
          judul={papan ? "Antrean belum diperbarui, data di bawah mungkin tertinggal" : "Antrean belum bisa dimuat"}
          pesan={galat}
          onUlang={muatSemua}
        />
      )}
      {siap ? <RingkasanHariIni papan={papan} jadwal={jadwal} izin={izin} /> : galat ? <MenuAntrean /> : <Kerangka />}
    </Halaman>
  );
}

const teksHari = (tanggal: string): string =>
  new Date(`${tanggal}T00:00`).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function KepalaBeranda({ hariIni, children }: { hariIni: string; children?: ReactNode }) {
  const can = useCan();
  return (
    <KepalaHalaman ikon={LayoutGrid} judul="Beranda antrean" deskripsi={`Rawat jalan, ${teksHari(hariIni)}`}>
      {children}
      {LAYAR.filter(({ izin }) => can(izin, "read")).map(({ href, label }) => (
        <Button key={href} asChild variant="secondary" size="xs" className={cn(SENTUH, "bg-white shadow-xs")}>
          <Link href={href} target="_blank" rel="noopener">
            <MonitorPlay aria-hidden="true" />
            {label}
            <span className="sr-only"> (tab baru)</span>
          </Link>
        </Button>
      ))}
      {can("antrean.anjungan", "read") && (
        <Button asChild size="xs" className={SENTUH}>
          <Link href="/ehis-antrian/apm" target="_blank" rel="noopener">
            <MonitorSmartphone aria-hidden="true" />
            Buka anjungan
            <span className="sr-only"> (tab baru)</span>
          </Link>
        </Button>
      )}
    </KepalaHalaman>
  );
}

function Kerangka() {
  return (
    <div role="status" className="@container flex flex-col gap-4">
      <span className="sr-only">Memuat beranda antrean</span>
      <div className={BARIS_ATAS}>
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
      <Skeleton className="h-52 rounded-xl" />
      <div className={cn(BARIS_BAWAH, DUA_KOLOM)}>
        <Skeleton className="h-110 rounded-xl" />
        <Skeleton className="h-110 rounded-xl" />
      </div>
    </div>
  );
}
