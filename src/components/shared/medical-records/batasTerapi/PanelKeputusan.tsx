import { ArrowRight, Check, CircleDashed } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { KakiForm } from "@/components/shared/KakiForm";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ARTI_STATUS } from "@/lib/batas-terapi/status";
import { daftarDibatasi } from "@/lib/batas-terapi/terapi";
import { MAKS_URAIAN } from "@/lib/schemas/batasTerapi/batasTerapi";
import { fokusMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import type { IsianBatas, KelengkapanBagian } from "./isianBatas";
import { tampilanStatus } from "./tampilanStatus";

const NADA = { emerald: "bg-emerald-50 text-emerald-950", rose: "bg-rose-50 text-rose-950", slate: "bg-slate-100 text-slate-900" };

function RingkasStatus({ isian: { status, terapi } }: { isian: IsianBatas }) {
  const { ikon: Ikon, nada } = tampilanStatus(status);
  const dibatasi = daftarDibatasi(terapi);
  return (
    <div className={cn("flex items-start gap-2 rounded-lg px-3 py-2.5", NADA[nada])}>
      <Ikon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 text-xs/relaxed">
        <p className="font-semibold">{status ? ARTI_STATUS[status].label : "Pilih statusnya dulu"}</p>
        {status && <p>{ARTI_STATUS[status].arti}</p>}
        {status && status !== "Penuh" && dibatasi.length > 0 && <p className="mt-1">{dibatasi.length} terapi lain dibatasi</p>}
      </div>
    </div>
  );
}

function Kelengkapan({ awalan, bagian }: { awalan: string; bagian: readonly KelengkapanBagian[] }) {
  if (bagian.length === 0) return null;
  return (
    <ul aria-label="Kelengkapan isian" className="flex flex-col">
      {bagian.map(({ judul, medan }) => (
        <li key={judul}>
          {medan ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => fokusMedan(awalan, { [medan]: judul })}
              className={cn(SENTUH, "group w-full justify-start gap-2 px-1.5 font-normal text-slate-700")}
            >
              <CircleDashed aria-hidden="true" className="text-amber-600" />
              {judul}
              <span className="ml-auto flex items-center gap-1 text-[11px] text-amber-800">Isi <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" /></span>
            </Button>
          ) : (
            <p className="flex h-6 items-center gap-2 px-1.5 text-xs text-slate-700">
              <Check role="img" aria-label="Lengkap" className="size-3 text-emerald-700" /> {judul}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PanelKeputusan({ awalan, isian, bagian, pesan, memproses, onUbah, onBatal }: {
  awalan: string;
  isian: IsianBatas;
  bagian: readonly KelengkapanBagian[];
  pesan: string | null;
  memproses: boolean;
  onUbah: (patch: Partial<IsianBatas>) => void;
  onBatal: { berubah: boolean; jalankan: () => void };
}) {
  return (
    <Card className={cn(KARTU, "min-w-0 gap-3 p-4 @4xl:sticky @4xl:top-0")}>
      <RingkasStatus isian={isian} />
      <Kelengkapan awalan={awalan} bagian={bagian} />
      <Medan id={`${awalan}-catatan`} label="Catatan (opsional)">
        {(atribut) => (
          <Textarea
            {...atribut}
            rows={2}
            maxLength={MAKS_URAIAN}
            value={isian.catatan}
            onChange={(e) => onUbah({ catatan: e.target.value })}
            className="min-h-14 bg-white md:text-xs"
          />
        )}
      </Medan>
      <KakiForm
        simpan="Tetapkan"
        galat={pesan}
        memproses={memproses}
        batal={onBatal.berubah
          ? <TombolBuangIsian judul="Buang isian ini?" isian={["Status, dasar, dan persetujuan yang sudah diisi"]} labelBuang="Buang" onBuang={onBatal.jalankan} disabled={memproses} className={SENTUH}>Batal</TombolBuangIsian>
          : <Button type="button" variant="ghost" size="xs" onClick={onBatal.jalankan} className={SENTUH}>Batal</Button>}
        className="border-t border-slate-100 pt-3"
      />
    </Card>
  );
}
