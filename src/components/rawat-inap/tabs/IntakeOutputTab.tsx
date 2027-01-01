import { Droplets } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSaat } from "@/hooks/useSaat";
import { balansHari, type SumberBalans } from "@/lib/cairan/balans";
import type { RawatInapPatientDetail } from "@/lib/data";
import { dinasPada } from "@/lib/shift/jamShift";
import { toLocalInputValue } from "@/lib/time/localTime";
import { BalansHariIni } from "./intakeOutput/BalansHariIni";
import { DaftarCairan } from "./intakeOutput/DaftarCairan";
import { FormCairan } from "./intakeOutput/FormCairan";
import { RiwayatCairan } from "./intakeOutput/RiwayatCairan";
import { useCairan } from "./intakeOutput/useCairan";

export default function IntakeOutputTab({ patient }: { patient: RawatInapPatientDetail }) {
  const { data, galat, muat, catat, hapus, simpanTarget, simpanIwl } = useCairan(patient);
  const kini = toLocalInputValue(new Date(useSaat()).toISOString());
  const sumber: SumberBalans | null = data && {
    entri: data.entries, pengukuran: data.pengukuran, iwlManual: data.iwlManual, aturan: data.aturanShift, masa: data.masa, kini,
  };
  const hariIni = data ? dinasPada(data.aturanShift, kini).tanggal : "";

  return (
    <Tabs defaultValue="hari-ini" data-accent="emerald" className="@container gap-3">
      <div className="flex flex-wrap items-center gap-x-3 rounded-xl bg-white px-4 pt-2 shadow-xs ring-1 ring-slate-200">
        <h2 className="flex items-center gap-1.5 py-1 text-sm font-semibold text-slate-900">
          <Droplets aria-hidden="true" className="size-4 text-sky-600" /> Cairan masuk dan keluar
        </h2>
        <TabsList variant="line" aria-label="Tampilan cairan" className="h-9 w-max gap-1 @xl:ml-auto">
          <TabsTrigger value="hari-ini" className="flex-none px-2.5 text-xs">Hari ini</TabsTrigger>
          <TabsTrigger value="riwayat" className="flex-none px-2.5 text-xs">Riwayat</TabsTrigger>
        </TabsList>
      </div>

      <GalatMuatan sebutan="Catatan cairan" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton className="h-80 rounded-xl" />}

      {data && sumber && (
        <>
          <TabsContent value="hari-ini" className="grid items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
            <div className="space-y-3">
              <FormCairan aturan={data.aturanShift} onCatat={catat} />
              <DaftarCairan entri={data.entries.filter((e) => e.tanggal === hariIni)} onHapus={hapus} />
            </div>
            <BalansHariIni
              hari={balansHari(sumber, hariIni)}
              target={data.target}
              onIwl={(volume) => simpanIwl({ tanggal: hariIni, volume })}
              onTarget={simpanTarget}
            />
          </TabsContent>
          <TabsContent value="riwayat"><RiwayatCairan sumber={sumber} /></TabsContent>
        </>
      )}
    </Tabs>
  );
}
