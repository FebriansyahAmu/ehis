import { useCallback, useState } from "react";
import { ChevronDown } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getKriteriaIntensif } from "@/lib/api/master/kriteriaIntensif";
import type { VersiLamaDTO } from "@/lib/schemas/master/kriteriaIntensif";
import { tanggalKalender, waktuSingkat } from "@/lib/time/localTime";
import { DaftarKriteria } from "./DaftarKriteria";

export function RiwayatVersi({ ruangan, lama, onTutup }: { ruangan: string; lama: readonly VersiLamaDTO[]; onTutup: () => void }) {
  return (
    <Sheet open onOpenChange={(buka) => !buka && onTutup()}>
      <SheetContent data-accent="emerald" className="w-full gap-0 bg-slate-50 p-0 text-foreground sm:max-w-xl">
        <SheetHeader className="border-b border-slate-200/70 bg-white px-5 py-4">
          <SheetTitle className="text-sm">Versi lama kriteria {ruangan}</SheetTitle>
          <SheetDescription className="text-xs">Penilaian yang sudah tersimpan tetap memakai versi pada saat itu.</SheetDescription>
        </SheetHeader>
        <ol className="@container relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {lama.map((v) => <li key={v.id}><VersiLama versi={v} /></li>)}
        </ol>
      </SheetContent>
    </Sheet>
  );
}

function VersiLama({ versi: { id, versi, nomorSk, tanggalSk, penyusun, berlakuAt, digantikanAt, jumlahMasuk, jumlahKeluar } }: { versi: VersiLamaDTO }) {
  const [buka, setBuka] = useState(false);
  return (
    <Collapsible open={buka} onOpenChange={setBuka} className="rounded-xl bg-white ring-1 ring-slate-200/80 ring-inset">
      <CollapsibleTrigger className="group flex w-full items-start gap-3 rounded-xl p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <BadgeNada tone="slate">Versi {versi}</BadgeNada>
            <span className="text-xs font-medium">SK {nomorSk}, {tanggalKalender(tanggalSk)}</span>
          </span>
          <span className="mt-1 block text-[11px]/relaxed text-muted-foreground">
            Berlaku {waktuSingkat(berlakuAt)}{digantikanAt && ` sampai ${waktuSingkat(digantikanAt)}`}. Disusun {penyusun}. {jumlahMasuk} masuk, {jumlahKeluar} keluar.
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pb-3">{buka && <IsiVersi id={id} />}</CollapsibleContent>
    </Collapsible>
  );
}

function IsiVersi({ id }: { id: string }) {
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getKriteriaIntensif(id, signal), [id]));
  if (galat) return <GalatSederhana judul="Versi ini tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />;
  if (!data) return <Skeleton aria-label="Memuat isi versi" className="h-40 rounded-lg" />;
  return <DaftarKriteria isi={data} />;
}
