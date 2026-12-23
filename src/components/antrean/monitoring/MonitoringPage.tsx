"use client";

import { Activity, RefreshCw } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { ModeKirim } from "@/lib/schemas/antrean/monitoring";
import { TANGGAL } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { Halaman, KepalaHalaman, SENTUH, useParamUrl } from "../shared/antreanUi";
import { useHariIni } from "../shared/useHariIni";
import { PapanMonitor } from "./PapanMonitor";
import { PilihHari } from "./PilihHari";
import { useAksiKirim, useMonitoring } from "./useMonitoring";

const MODE: Record<ModeKirim, { label: string; nada: BadgeTone } | null> = {
  mock: { label: "Kiriman simulasi", nada: "slate" },
  sandbox: { label: "Sandbox BPJS", nada: "sky" },
  prod: null,
};

function useTanggalUrl(hariIni: string): [string, (tanggal: string) => void] {
  const [mentah, ubah] = useParamUrl("tanggal");
  const sah = TANGGAL.safeParse(mentah).data;
  const tanggal = sah && sah < hariIni ? sah : hariIni;
  return [tanggal, (pilihan) => ubah(pilihan < hariIni ? pilihan : null)];
}

export function MonitoringPage({ hariIniServer }: { hariIniServer: string }) {
  const can = useCan();
  const hariIni = useHariIni(hariIniServer);
  const [tanggal, setTanggal] = useTanggalUrl(hariIni);
  const { isi, galat, memuat, muat } = useMonitoring(tanggal);
  const aksi = useAksiKirim(muat);
  const mode = isi && MODE[isi.mode];

  return (
    <Halaman>
      <KepalaHalaman ikon={Activity} judul="Monitoring" deskripsi="Kiriman waktu pelayanan (task) tiap antrean ke Antrol BPJS">
        {mode && <BadgeNada tone={mode.nada}>{mode.label}</BadgeNada>}
        <PilihHari tanggal={tanggal} hariIni={hariIni} onPilih={setTanggal} />
        <Button variant="ghost" size="xs" className={SENTUH} onClick={() => void muat("penuh")}>
          <RefreshCw aria-hidden="true" className={cn(memuat && "motion-safe:animate-spin")} />
          Muat ulang
        </Button>
      </KepalaHalaman>

      {galat && (
        <GalatSederhana
          judul={isi ? "Monitoring belum diperbarui, data di bawah mungkin tertinggal" : "Monitoring belum bisa dimuat"}
          pesan={galat}
          onUlang={() => void muat("penuh")}
        />
      )}
      {isi ? (
        <PapanMonitor
          antrean={isi.antrean}
          judul={tanggal === hariIni ? "Antrean hari ini" : `Antrean ${teksTanggal(tanggal)}`}
          boleh={can("antrean.monitoring", "update")}
          aksi={aksi}
          onKirimSemua={() => void aksi.kirimUlang({ tanggal })}
        />
      ) : (
        !galat && <Kerangka />
      )}
    </Halaman>
  );
}

function Kerangka() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Memuat monitoring</span>
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
