import { useState } from "react";
import { Droplets, Plus } from "lucide-react";
import { Catatan, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/contexts/SessionContext";
import { useSaat } from "@/hooks/useSaat";
import { balansHari, type SumberBalans } from "@/lib/cairan/balans";
import { adalahUuid } from "@/lib/core/uuid";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import type { IntakeOutputDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { dinasPada } from "@/lib/shift/jamShift";
import { toLocalInputValue } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { BalansHariIni } from "./BalansHariIni";
import { CatatCairan } from "./CatatCairan";
import { DaftarCairan } from "./DaftarCairan";
import { DRAF_CAIRAN } from "./isianCairan";
import { RiwayatCairan } from "./RiwayatCairan";
import { simpanIwl, simpanTarget, useCairan } from "./useCairan";

interface Props {
  kunjunganId: string;
  contoh?: IntakeOutputDTO;
}

export function CairanTab({ kunjunganId, contoh }: Props) {
  if (adalahUuid(kunjunganId)) return <CairanTersimpan kunjunganId={kunjunganId} />;
  return contoh ? <TampilanCairan kunjunganId={kunjunganId} data={contoh} /> : <Catatan>Catatan cairan hanya tersedia untuk kunjungan yang terdaftar.</Catatan>;
}

function CairanTersimpan({ kunjunganId }: { kunjunganId: string }) {
  const { can } = useSession();
  const { data, galat, muat } = useCairan(kunjunganId);
  return (
    <div className="space-y-3">
      <GalatMuatan sebutan="Catatan cairan" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton aria-label="Memuat catatan cairan" className="h-80 rounded-xl" />}
      {data && <TampilanCairan kunjunganId={kunjunganId} data={data} bolehCatat={can("clinical.rekammedis", "create")} bolehUbah={can("clinical.rekammedis", "update")} />}
    </div>
  );
}

function TampilanCairan({ kunjunganId, data, bolehCatat = false, bolehUbah = false }: { kunjunganId: string; data: IntakeOutputDTO; bolehCatat?: boolean; bolehUbah?: boolean }) {
  const [mencatat, setMencatat] = useState(false);
  const adaDraf = useAdaDraf(DRAF_CAIRAN, kunjunganId);
  const { entries, target, bolehTarget, pengukuran, iwlManual, aturanShift: aturan, masa } = data;
  const kini = toLocalInputValue(new Date(useSaat()).toISOString());
  const hariIni = dinasPada(aturan, kini).tanggal;
  const sumber: SumberBalans = { entri: entries, pengukuran, iwlManual, aturan, masa, kini };

  return (
    <Tabs defaultValue="hari-ini" data-accent="emerald" className="@container gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-white px-4 pt-2 shadow-xs ring-1 ring-slate-200">
        <h2 className="flex items-center gap-1.5 py-1 text-sm font-semibold text-slate-900">
          <Droplets aria-hidden="true" className="size-4 text-sky-600" /> Cairan masuk dan keluar
        </h2>
        {bolehCatat && (
          <Button type="button" size="xs" className={cn(SENTUH, TOMBOL_UTAMA, "ml-auto")} onClick={() => setMencatat(true)}>
            <Plus aria-hidden="true" />{adaDraf ? "Lanjutkan isian" : "Catat cairan"}
          </Button>
        )}
        <TabsList variant="line" aria-label="Tampilan cairan" className="h-9 w-max basis-full justify-start gap-1 @xl:basis-auto">
          <TabsTrigger value="hari-ini" className="flex-none px-2.5 text-xs">Hari ini</TabsTrigger>
          <TabsTrigger value="riwayat" className="flex-none px-2.5 text-xs">Riwayat</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="hari-ini" className="grid items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
        <DaftarCairan kunjunganId={kunjunganId} entri={entries.filter((e) => e.tanggal === hariIni)} bolehBatal={bolehUbah} />
        <BalansHariIni
          hari={balansHari(sumber, hariIni)}
          target={target}
          onIwl={bolehCatat ? (volume) => simpanIwl(kunjunganId, { tanggal: hariIni, volume }) : null}
          onTarget={bolehTarget && bolehUbah ? (isi) => simpanTarget(kunjunganId, isi) : null}
        />
      </TabsContent>
      <TabsContent value="riwayat"><RiwayatCairan sumber={sumber} /></TabsContent>
      {mencatat && <CatatCairan kunjunganId={kunjunganId} onTutup={() => setMencatat(false)} />}
    </Tabs>
  );
}
