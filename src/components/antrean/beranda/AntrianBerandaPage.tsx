"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { LayoutGrid, RefreshCw } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useBelumSelesai } from "@/components/shared/kunjungan/useBelumSelesai";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { useMuat } from "@/hooks/useMuat";
import { listJadwalAntrean } from "@/lib/api/antrean/jadwal";
import { halamanBelumSelesai } from "@/lib/kunjungan/belumSelesai";
import { cn } from "@/lib/ui/utils";
import { usePapanAntrean } from "../board/usePapanAntrean";
import { Halaman, KepalaHalaman, SENTUH } from "../shared/antreanUi";
import { LAYAR_ANTREAN } from "../shared/layarAntrean";
import { useHariIni } from "../shared/useHariIni";
import { MenuAntrean } from "./MenuAntrean";
import { BARIS_ATAS, BARIS_BAWAH, DUA_KOLOM, RingkasanHariIni } from "./RingkasanHariIni";

const JEDA_MS = 30_000;
const LAYAR_UTAMA = "antrean.anjungan";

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
  const halaman = halamanBelumSelesai(can);
  const { data: tertinggal, muat: muatTertinggal } = useBelumSelesai(halaman !== null);
  const siap = papan !== null && (jadwal.data !== null || jadwal.galat !== null);

  function muatSemua() {
    void muat("penuh");
    void jadwal.muat();
    void muatTertinggal();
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
      {siap ? (
        <RingkasanHariIni
          papan={papan}
          jadwal={jadwal}
          izin={izin}
          belumSelesai={tertinggal && halaman ? { ...tertinggal, halaman } : null}
        />
      ) : galat ? (
        <MenuAntrean />
      ) : (
        <Kerangka />
      )}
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
      {LAYAR_ANTREAN.filter(({ izin }) => can(izin, "read")).map(({ izin, href, ikon: Ikon, label }) => (
        <Button
          key={izin}
          asChild
          variant={izin === LAYAR_UTAMA ? "default" : "secondary"}
          size="xs"
          className={cn(SENTUH, izin !== LAYAR_UTAMA && "bg-white shadow-xs")}
        >
          <Link href={href} target="_blank" rel="noopener">
            <Ikon aria-hidden="true" />
            {label}
            <span className="sr-only"> (tab baru)</span>
          </Link>
        </Button>
      ))}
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
