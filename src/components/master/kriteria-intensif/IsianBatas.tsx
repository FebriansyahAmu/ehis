import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BANDING_DUA, BANDING_KEADAAN, BANDING_SATU, duaBatas, LABEL_BANDING } from "@/lib/intensif/kriteria/batas";
import { ANGKA, KEADAAN, KELOMPOK_PARAMETER, PARAMETER, parameterAngka, type KodeParameter } from "@/lib/intensif/kriteria/parameter";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { cn } from "@/lib/ui/utils";
import { pilihParameter, type IsianKriteria } from "./isianKriteria";

const PEMICU = "w-full bg-white text-xs data-[size=sm]:h-8";
const DAFTAR = Object.keys(PARAMETER) as KodeParameter[];

interface Props {
  awalan: string;
  isian: IsianKriteria;
  galat: GalatIsian;
  onUbah: (patch: Partial<IsianKriteria>) => void;
}

export function IsianBatas({ awalan, isian, galat, onUbah }: Props) {
  const { parameter, banding } = isian;
  return (
    <div className="mt-3 grid grid-cols-2 items-start gap-3 border-t border-slate-100 pt-3">
      <BagianMedan awalan={awalan} medan="batas.parameter" className="col-span-2">
        <Medan id={`${awalan}-parameter`} label="Data yang dibaca" galat={galat["batas.parameter"]}>
          {(atribut) => (
            <Select value={parameter} onValueChange={(v) => onUbah(pilihParameter(isian, v as KodeParameter))}>
              <SelectTrigger {...atribut} size="sm" className={PEMICU}><SelectValue placeholder="Pilih data pasien" /></SelectTrigger>
              <SelectContent data-accent="emerald">
                {KELOMPOK_PARAMETER.map((kelompok) => (
                  <SelectGroup key={kelompok}>
                    <SelectLabel className="text-[11px]">{kelompok}</SelectLabel>
                    {DAFTAR.filter((kode) => PARAMETER[kode].kelompok === kelompok).map((kode) => (
                      <SelectItem key={kode} value={kode} className="text-xs">{PARAMETER[kode].label}</SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          )}
        </Medan>
      </BagianMedan>
      {parameter && !parameterAngka(parameter) && (
        <div className="col-span-2">
          <PilihanIsian
            judul="Terpenuhi bila"
            opsi={BANDING_KEADAAN.map((nilai) => ({ nilai, label: KEADAAN[parameter][nilai] }))}
            nilai={BANDING_KEADAAN.find((b) => b === banding) ?? null}
            onUbah={(b) => onUbah({ banding: b })}
            kolom="grid-cols-1 @md:grid-cols-2"
          />
        </div>
      )}
      {parameter && parameterAngka(parameter) && (
        <>
          <Medan id={`${awalan}-banding`} label="Terpenuhi bila" className={cn(duaBatas(banding) && "col-span-2")}>
            {(atribut) => (
              <Select value={banding} onValueChange={(b) => onUbah({ banding: b })}>
                <SelectTrigger {...atribut} size="sm" className={PEMICU}><SelectValue /></SelectTrigger>
                <SelectContent data-accent="emerald">
                  {[...BANDING_SATU, ...BANDING_DUA].map((b) => <SelectItem key={b} value={b} className="text-xs">{LABEL_BANDING[b]}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </Medan>
          <IsianNilai awalan={awalan} medan="nilai" label={duaBatas(banding) ? "Batas bawah" : "Nilai"} satuan={ANGKA[parameter].satuan} nilai={isian.nilai} galat={galat} onUbah={onUbah} />
          {duaBatas(banding) && <IsianNilai awalan={awalan} medan="sampai" label="Batas atas" satuan={ANGKA[parameter].satuan} nilai={isian.sampai} galat={galat} onUbah={onUbah} />}
        </>
      )}
    </div>
  );
}

function IsianNilai({ awalan, medan, label, satuan, nilai, galat, onUbah }: Pick<Props, "awalan" | "galat" | "onUbah"> & {
  medan: "nilai" | "sampai";
  label: string;
  satuan: string;
  nilai: string;
}) {
  return (
    <BagianMedan awalan={awalan} medan={`batas.${medan}`}>
      <Medan id={`${awalan}-${medan}`} label={satuan ? `${label} (${satuan})` : label} galat={galat[`batas.${medan}`]}>
        {(atribut) => <Input {...atribut} inputMode="decimal" autoComplete="off" value={nilai} onChange={(e) => onUbah({ [medan]: e.target.value })} className="h-8 bg-white tabular-nums md:text-xs" />}
      </Medan>
    </BagianMedan>
  );
}
