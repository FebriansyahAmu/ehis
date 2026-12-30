import { useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { gpsTerisi, isiKoordinat } from "@/lib/master/ruangan/koordinat";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import type { GPS } from "../ruanganShared";

const KOORDINAT = [
  { medan: "lat", label: "Latitude", contoh: "-6.1944" },
  { medan: "lng", label: "Longitude", contoh: "106.8229" },
] as const;

export function BagianGps({
  id, nilai, terkunci, galat, onUbah,
}: {
  id: string;
  nilai: GPS | undefined;
  terkunci: boolean;
  galat: GalatIsian;
  onUbah: (nilai: GPS | undefined) => void;
}) {
  const [dibuka, setDibuka] = useState(gpsTerisi(nilai));
  const [medanSalah] = Object.keys(galat);
  if (!dibuka && KOORDINAT.some(({ medan }) => galat[`gps.${medan}`])) setDibuka(true);

  return (
    <Collapsible data-accent="teal" open={dibuka} onOpenChange={setDibuka} className="rounded-xl border border-slate-200 bg-white">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600">
        <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-md bg-slate-100 text-slate-500">
          <MapPin className="size-3" />
        </span>
        <span className="text-[11px] font-bold text-slate-800">Koordinat GPS</span>
        <span className="text-[11px] text-slate-600">(opsional)</span>
        <ChevronDown aria-hidden="true" className="ml-auto size-3.5 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 border-t border-slate-100 px-3.5 pt-3 pb-3.5">
        <p className="text-[11px] text-pretty text-slate-600">
          Isi keduanya atau kosongkan keduanya. Koordinat yang disalin dari Google Maps bisa ditempel di salah satu isian.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {KOORDINAT.map(({ medan, label, contoh }) => {
            const kunci = kunciMedan(id, `gps.${medan}`);
            return (
              <div key={medan} data-medan={kunci}>
                <Medan id={kunci} label={label} galat={galat[`gps.${medan}`]}>
                  {(atribut) => (
                    <Input
                      {...atribut}
                      autoFocus={medanSalah === `gps.${medan}`}
                      value={nilai?.[medan] ?? ""}
                      onChange={(e) => onUbah(isiKoordinat(nilai, medan, e.target.value))}
                      disabled={terkunci}
                      placeholder={contoh}
                      maxLength={60}
                      autoComplete="off"
                      className="h-8 tabular-nums md:text-xs"
                    />
                  )}
                </Medan>
              </div>
            );
          })}
        </div>
        {!terkunci && gpsTerisi(nilai) && (
          <Button type="button" variant="ghost" size="xs" className="self-start" onClick={() => onUbah(undefined)}>
            Hapus koordinat
          </Button>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
