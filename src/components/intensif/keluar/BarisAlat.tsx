import { ArrowUpRight } from "lucide-react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { AlatKeluarDTO } from "@/lib/schemas/intensif/keluar";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import { ketAlat } from "./RingkasTerapi";

interface Props {
  awalan: string;
  alat: AlatKeluarDTO;
  dilanjutkan: boolean;
  galat?: string;
  onUbah: (dilanjutkan: boolean) => void;
  onHentikan: () => void;
}

export function BarisAlat({ awalan, alat, dilanjutkan, galat, onUbah, onHentikan }: Props) {
  const id = kunciMedan(awalan, alat.id);
  return (
    <BagianMedan awalan={awalan} medan={alat.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3">
      <Checkbox id={id} checked={dilanjutkan} onCheckedChange={(v) => onUbah(v === true)} aria-invalid={galat ? true : undefined} aria-describedby={`${id}-ket`} className="mt-0.5 bg-white" />
      <div className="min-w-0 flex-1 basis-48">
        <Label htmlFor={id} className="text-xs font-medium wrap-anywhere">{alat.nama} dilanjutkan</Label>
        <p id={`${id}-ket`} className={cn("mt-0.5 text-[11px]/relaxed tabular-nums", galat ? "text-rose-700" : "text-slate-600")}>{galat ?? ketAlat(alat)}</p>
      </div>
      <Button type="button" variant="ghost" size="xs" onClick={onHentikan} className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}>
        Hentikan di {alat.jenis}<ArrowUpRight aria-hidden="true" /><span className="sr-only"> {alat.nama}</span>
      </Button>
    </BagianMedan>
  );
}
