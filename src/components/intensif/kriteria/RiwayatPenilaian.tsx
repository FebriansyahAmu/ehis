import { useId } from "react";
import { BadgeCheck, Check, ChevronDown, Clock, Minus } from "lucide-react";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useSaat } from "@/hooks/useSaat";
import { tulisKeputusan } from "@/lib/intensif/jawaban";
import { perKelompok } from "@/lib/intensif/kriteria/kriteria";
import type { ButirDinilai, PenilaianIntensifDTO } from "@/lib/schemas/intensif/penilaian";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { bedaDariData, hitungButir, lewatWaktu } from "./isianPenilaian";
import { JudulKelompok, NilaiButir, TAMPILAN_ARAH } from "./kriteriaUi";

export function RiwayatPenilaian({ riwayat }: { riwayat: readonly PenilaianIntensifDTO[] }) {
  const id = useId();
  const saat = useSaat();
  if (riwayat.length === 0) return null;
  return (
    <Card className={cn(KARTU, "min-w-0")}>
      <section aria-labelledby={id}>
        <h3 id={id} className="px-4 py-3 text-sm font-semibold">
          Riwayat penilaian <span className="font-normal text-muted-foreground tabular-nums">{riwayat.length}</span>
        </h3>
        <ol className="divide-y divide-slate-100 border-t border-slate-100">
          {riwayat.map((p) => <li key={p.id}><BarisRiwayat penilaian={p} lewat={lewatWaktu(p, saat)} /></li>)}
        </ol>
      </section>
    </Card>
  );
}

export function BarisRiwayat({ penilaian, lewat }: { penilaian: PenilaianIntensifDTO; lewat: boolean }) {
  const { arah, butir, alasan, penilai, dokter, disetujuiAt, dinilaiAt, ruanganNama, kriteriaVersi, nomorSk } = penilaian;
  const { ikon: Ikon, nada } = TAMPILAN_ARAH[arah];
  const { jumlah, terpenuhi } = hitungButir(butir);
  return (
    <Collapsible>
      <CollapsibleTrigger disabled={jumlah === 0} className="group flex w-full items-start gap-3 px-4 py-3 text-left outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <BadgeNada tone={nada}><Ikon aria-hidden="true" /> {arah}</BadgeNada>
            <span className="text-xs font-medium text-slate-900">{tulisKeputusan(penilaian)}</span>
          </span>
          <span className="mt-1 block text-[11px]/relaxed text-muted-foreground tabular-nums">
            {waktuSingkat(dinilaiAt)}, {ruanganNama}. {jumlah > 0 ? `${terpenuhi} dari ${jumlah} kriteria` : "Kriteria tidak dinilai"}. Dicatat {penilai}.
          </span>
          {alasan && <span className="mt-0.5 block text-xs/relaxed text-slate-700">Alasan: {alasan}</span>}
          <span className="mt-1.5 flex flex-wrap gap-1">
            {disetujuiAt
              ? <Badge className="bg-emerald-50 text-left whitespace-normal text-emerald-900"><BadgeCheck aria-hidden="true" /> Disetujui {dokter}</Badge>
              : <Badge className={cn("text-left whitespace-normal", lewat ? "bg-rose-50 text-rose-900" : "bg-amber-50 text-amber-900")}><Clock aria-hidden="true" /> {lewat ? "Lewat 24 jam menunggu" : "Menunggu"} {dokter}</Badge>}
            {jumlah > 0 && kriteriaVersi === null && <Badge className="bg-slate-100 text-slate-700">Memakai draf kriteria</Badge>}
          </span>
        </span>
        {jumlah > 0 && <ChevronDown aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 px-4 pb-4">
        {perKelompok(butir).map(({ kelompok, isi }) => (
          <div key={kelompok}>
            <JudulKelompok kelompok={kelompok} />
            <ul className="mt-1 flex flex-col gap-2">{isi.map((b) => <ButirRiwayat key={b.id} butir={b} />)}</ul>
          </div>
        ))}
        {nomorSk && <p className="text-[11px] text-muted-foreground">Kriteria versi {kriteriaVersi}, SK {nomorSk}</p>}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ButirRiwayat({ butir }: { butir: ButirDinilai }) {
  const Ikon = butir.terpenuhi ? Check : Minus;
  return (
    <li className="flex items-start gap-2">
      <Ikon role="img" aria-label={butir.terpenuhi ? "Terpenuhi" : "Tidak terpenuhi"} className={cn("mt-0.5 size-3.5 shrink-0", butir.terpenuhi ? "text-emerald-700" : "text-slate-400")} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs/relaxed", butir.terpenuhi ? "font-medium text-slate-900" : "text-slate-600")}>
          {butir.teks}
          {bedaDariData(butir) && <Badge className="ml-1.5 bg-amber-50 text-amber-900">Diubah petugas</Badge>}
        </p>
        <NilaiButir butir={butir} />
      </div>
    </li>
  );
}
