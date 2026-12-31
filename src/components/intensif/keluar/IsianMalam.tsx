import { MoonStar } from "lucide-react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { Medan } from "@/components/shared/Medan";
import { Textarea } from "@/components/ui/textarea";
import { MAKS_ALASAN_MALAM } from "@/lib/schemas/mutasi";
import type { SerahTerima } from "./useSerahTerima";

export function IsianMalam({ awalan, serah: { malam, alasanMalam, galat, ubahAlasan } }: { awalan: string; serah: SerahTerima }) {
  if (!malam) return null;
  return (
    <BagianMedan awalan={awalan} medan="alasanMalam" className="rounded-lg bg-amber-50 px-3 py-2.5">
      <p className="mb-2 flex items-start gap-1.5 text-xs/relaxed text-amber-950">
        <MoonStar aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
        Pindah dari ruangan intensif antara pukul 19.00 dan 07.00 sebaiknya dihindari. Bila tetap perlu, tulis alasannya.
      </p>
      <Medan id={`${awalan}-alasanMalam`} label="Alasan pindah malam ini" galat={galat.alasanMalam} ket="Wajib, dan tersimpan di riwayat mutasi">
        {(atribut) => (
          <Textarea
            {...atribut}
            rows={2}
            maxLength={MAKS_ALASAN_MALAM}
            value={alasanMalam}
            onChange={(e) => ubahAlasan(e.target.value)}
            className="min-h-14 bg-white text-xs md:text-xs"
          />
        )}
      </Medan>
    </BagianMedan>
  );
}
