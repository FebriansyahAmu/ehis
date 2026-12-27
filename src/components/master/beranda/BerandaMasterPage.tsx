"use client";

import { LayoutGrid, RotateCw } from "lucide-react";
import { Halaman, KepalaHalaman, SENTUH } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useSegarSaatTerlihat } from "@/hooks/useSegarSaatTerlihat";
import { getBerandaMaster } from "@/lib/api/master/beranda";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { susunKesiapan } from "@/lib/master/beranda/kesiapan";
import type { BerandaMasterDTO } from "@/lib/schemas/master/beranda";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { KartuIzinPraktik } from "./KartuIzinPraktik";
import { KartuKesiapan } from "./KartuKesiapan";
import { KartuKomposisi } from "./KartuKomposisi";
import { KartuSkor } from "./KartuSkor";
import { MenuMaster } from "./MenuMaster";
import { KartuPerubahan } from "./perubahan/KartuPerubahan";
import { RingkasanMaster } from "./RingkasanMaster";

interface BerandaTerkini extends BerandaMasterDTO {
  waktu: number;
}

const ingatan = makeIngatan<BerandaTerkini>({ maks: 1 });
const ambil = async (signal: AbortSignal): Promise<BerandaTerkini> => ({ ...(await getBerandaMaster(signal)), waktu: Date.now() });

function KerangkaBeranda() {
  return (
    <div aria-busy="true" aria-label="Memuat beranda master" className="@container flex flex-col gap-4">
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

const BUTIR_SKOR = 3;
const BUTIR_SKOR_TANPA_IZIN = 5;

function IsiBeranda({ data }: { data: BerandaMasterDTO }) {
  const { izinPraktik, perubahan } = data;
  const kesiapan = susunKesiapan(data.kesiapan);
  const komposisi = <KartuKomposisi komposisi={data.komposisi} />;
  return (
    <div className="@container flex flex-col gap-4">
      <div className={cn("grid grid-cols-1 gap-4", kesiapan.length > 0 && "@4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
        <KartuSkor kesiapan={kesiapan} maks={izinPraktik ? BUTIR_SKOR + izinPraktik.perluDiurus.length : BUTIR_SKOR_TANPA_IZIN} />
        <div className="flex min-w-0 flex-col gap-4">
          <RingkasanMaster jumlah={data.jumlah} />
          {izinPraktik ? <KartuIzinPraktik izin={izinPraktik} /> : komposisi}
        </div>
      </div>
      <KartuKesiapan kesiapan={kesiapan} />
      <div className={cn("grid grid-cols-1 items-start gap-4", izinPraktik && perubahan && "@4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]")}>
        {perubahan && <KartuPerubahan perubahan={perubahan} />}
        {izinPraktik && komposisi}
      </div>
    </div>
  );
}

export default function BerandaMasterPage() {
  const { data, terkini, galat, memuat, muat } = useMuatIngat(ingatan, "beranda", ambil);
  useSegarSaatTerlihat(terkini, muat);

  return (
    <Halaman>
      <KepalaHalaman ikon={LayoutGrid} judul="Beranda master" deskripsi="Kelengkapan, isi, dan perubahan data acuan rumah sakit">
        {data && <span className="text-[11px] text-muted-foreground tabular-nums">Diperbarui {jamLokal(data.dihitungAt)}</span>}
        <Button type="button" variant="outline" size="xs" onClick={() => void muat()} className={SENTUH}>
          <RotateCw aria-hidden="true" className={cn(memuat && "motion-safe:animate-spin")} />
          Muat ulang
        </Button>
      </KepalaHalaman>
      {galat && <GalatSederhana judul="Beranda belum bisa diperbarui" pesan={galat} onUlang={() => void muat()} />}
      {data ? <IsiBeranda data={data} /> : !galat && <KerangkaBeranda />}
      <MenuMaster jumlah={data?.jumlah ?? {}} />
    </Halaman>
  );
}
