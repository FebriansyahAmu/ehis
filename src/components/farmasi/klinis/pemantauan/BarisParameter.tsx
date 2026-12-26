import { Trash2 } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { cn } from "@/lib/ui/utils";
import { BagianMedan } from "../BagianMedan";
import type { BarisParameter as Baris } from "./isianPemantauan";

const KOLOM: readonly { medan: keyof Baris; label: string; maks: number; angka?: boolean; contoh?: string }[] = [
  { medan: "nama", label: "Parameter", maks: BATAS_KLINIS.nama },
  { medan: "satuan", label: "Satuan", maks: BATAS_KLINIS.satuan },
  { medan: "bawah", label: "Target bawah", maks: 12, angka: true },
  { medan: "atas", label: "Target atas", maks: 12, angka: true },
  { medan: "frekuensi", label: "Diperiksa", maks: BATAS_KLINIS.frekuensi, contoh: "Tiap 24 jam" },
];

export function BarisParameter({ awalan, urut, baris, galat, onUbah, onHapus }: {
  awalan: string;
  urut: number;
  baris: Baris;
  galat: GalatIsian;
  onUbah: (perubahan: Partial<Baris>) => void;
  onHapus?: () => void;
}) {
  return (
    <fieldset className="grid grid-cols-2 items-start gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset @2xl:grid-cols-[2fr_1fr_1fr_1fr_1.5fr_1.5rem]">
      <legend className="sr-only">Parameter {urut + 1}</legend>
      {KOLOM.map(({ medan, label, maks, angka, contoh }) => {
        const kunci = `parameter.${urut}.${medan}`;
        return (
          <BagianMedan key={medan} awalan={awalan} medan={kunci} className={cn((medan === "nama" || medan === "frekuensi") && "col-span-2 @2xl:col-span-1")}>
            <Medan id={`${awalan}-${urut}-${medan}`} label={label} galat={galat[kunci]}>
              {(atribut) => (
                <Input
                  {...atribut}
                  maxLength={maks}
                  inputMode={angka ? "decimal" : undefined}
                  placeholder={contoh}
                  value={baris[medan]}
                  onChange={(e) => onUbah({ [medan]: e.target.value })}
                  className={cn("h-8 bg-white text-xs md:text-xs", angka && "tabular-nums")}
                />
              )}
            </Medan>
          </BagianMedan>
        );
      })}
      {onHapus && (
        <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "mt-6 text-slate-500 hover:text-rose-700")} aria-label={`Hapus parameter ${baris.nama || urut + 1}`} onClick={onHapus}>
          <Trash2 aria-hidden="true" />
        </Button>
      )}
    </fieldset>
  );
}
