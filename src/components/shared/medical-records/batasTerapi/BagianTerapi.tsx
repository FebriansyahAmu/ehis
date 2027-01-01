import { ChevronDown } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { SENTUH, Segmen } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Textarea } from "@/components/ui/textarea";
import { KEPUTUSAN_TERAPI, KODE_TERAPI, LABEL_KEPUTUSAN, TERAPI, TETAP_DIBERIKAN, type KeputusanTerapi, type KodeTerapi, type TerapiDibatasi } from "@/lib/batas-terapi/terapi";
import { MAKS_URAIAN } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { KebijakanBatasTerapiDTO } from "@/lib/schemas/master/kebijakanBatasTerapi";
import { tanggalKalender } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import type { PropsBagian } from "./propsBagian";

const TETAP = "Tetap";
type Pilihan = KeputusanTerapi | typeof TETAP;

const OPSI: { value: Pilihan; label: string }[] = [
  { value: TETAP, label: "Diberikan" },
  ...KEPUTUSAN_TERAPI.map((value) => ({ value, label: LABEL_KEPUTUSAN[value] })),
];

const [pertama, ...lain] = new Intl.ListFormat("id-ID").format(TETAP_DIBERIKAN.map((nama) => nama.toLowerCase()));
const KET_TETAP = `${pertama.toUpperCase()}${lain.join("")} selalu tetap diberikan`;

function putuskan(terapi: TerapiDibatasi, kode: KodeTerapi, pilihan: Pilihan): TerapiDibatasi {
  const baru: Partial<Record<KodeTerapi, KeputusanTerapi>> = { ...terapi };
  if (pilihan === TETAP) delete baru[kode];
  else baru[kode] = pilihan;
  return baru;
}

function Kriteria({ kebijakan }: { kebijakan: KebijakanBatasTerapiDTO }) {
  return (
    <Collapsible className="rounded-lg bg-slate-50 px-3 py-2">
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "group h-auto w-full justify-between gap-2 px-0 py-0.5 text-left whitespace-normal hover:bg-transparent")}>
          Kriteria menurut Keputusan Direktur {kebijakan.nomorSk}, {tanggalKalender(kebijakan.tanggalSk)}
          <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1.5 text-xs/relaxed whitespace-pre-line text-slate-700">{kebijakan.kriteria}</CollapsibleContent>
    </Collapsible>
  );
}

export function BagianTerapi({ awalan, isian, galat, kebijakan, onUbah }: PropsBagian & { kebijakan: KebijakanBatasTerapiDTO | null }) {
  const { terapi } = isian;
  return (
    <BagianKartu
      judul="Terapi lain yang dibatasi"
      ket={KET_TETAP}
    >
      <BagianMedan awalan={awalan} medan="terapi" className="flex flex-col gap-3">
        {kebijakan && <Kriteria kebijakan={kebijakan} />}
        <p role="alert" className="text-[11px] text-rose-700 empty:hidden">{galat.terapi}</p>
        <ul className="divide-y divide-slate-100">
          {KODE_TERAPI.map((kode) => (
            <li key={kode} className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-md px-2 py-1.5", terapi[kode] && "bg-rose-50/70")}>
              <span className="min-w-40 flex-1 text-xs text-slate-900">{TERAPI[kode]}</span>
              <Segmen label={TERAPI[kode]} value={terapi[kode] ?? TETAP} onChange={(pilihan) => onUbah({ terapi: putuskan(terapi, kode, pilihan) })} opsi={OPSI} />
            </li>
          ))}
        </ul>
        <Catatan>Yang ditulis di sini adalah keputusannya. Obat, infus, atau ventilator yang sedang berjalan tetap dihentikan di menunya masing-masing.</Catatan>
      </BagianMedan>
    </BagianKartu>
  );
}

export function BagianPerawatan({ awalan, isian, galat, onUbah }: PropsBagian) {
  return (
    <BagianKartu judul="Perawatan yang tetap diberikan">
      <BagianMedan awalan={awalan} medan="perawatan">
        <Medan id={`${awalan}-perawatan`} label="Rencana perawatan" galat={galat.perawatan} ket="Contoh: obat nyeri, oksigen, kebersihan mulut, pendampingan rohani">
          {(atribut) => (
            <Textarea
              {...atribut}
              rows={2}
              maxLength={MAKS_URAIAN}
              value={isian.perawatan}
              onChange={(e) => onUbah({ perawatan: e.target.value })}
              className="min-h-16 bg-white md:text-xs"
            />
          )}
        </Medan>
      </BagianMedan>
    </BagianKartu>
  );
}
