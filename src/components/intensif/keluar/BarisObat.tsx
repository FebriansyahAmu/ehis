import { SlidersHorizontal } from "lucide-react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { ALASAN_STOP, KEPUTUSAN_OBAT, type IsiKeputusan, type KeputusanObat } from "@/lib/intensif/keputusan";
import { LABEL_HENTI, type AlasanHenti } from "@/lib/resep/henti";
import { MAKS_CATATAN, type ObatKeluarDTO } from "@/lib/schemas/intensif/keluar";
import { cn } from "@/lib/ui/utils";
import { ketObat, NamaObat } from "./RingkasTerapi";

const LABEL: Record<KeputusanObat, string> = { Lanjut: "Lanjut", Tunda: "Tunda", Stop: "Berhenti" };
const OPSI = KEPUTUSAN_OBAT.map((nilai) => ({ nilai, label: LABEL[nilai] }));

const CATATAN: Record<Exclude<KeputusanObat, "Lanjut">, string> = {
  Tunda: "Alasan ditunda dan kapan dinilai lagi",
  Stop: "Keterangan berhenti",
};

interface Props {
  awalan: string;
  obat: ObatKeluarDTO;
  nilai: IsiKeputusan;
  galat?: string;
  onUbah: (nilai: IsiKeputusan) => void;
  onSesuaikan: () => Promise<void>;
}

export function BarisObat({ awalan, obat, nilai, galat, onUbah, onSesuaikan }: Props) {
  const { memproses, galat: galatSalin, jalankan } = useAksi();
  const { keputusan, alasan, catatan } = nilai;
  return (
    <BagianMedan awalan={awalan} medan={obat.id} className="flex flex-col gap-2 py-3">
      <div className="grid gap-x-4 gap-y-2 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col items-start gap-1">
          <p className="text-xs font-medium wrap-anywhere text-slate-900"><NamaObat obat={obat} /></p>
          <p className="text-[11px]/relaxed wrap-anywhere text-slate-600 tabular-nums">{ketObat(obat)}</p>
          <Button type="button" variant="ghost" size="xs" aria-disabled={memproses} onClick={() => void jalankan(onSesuaikan)} className={cn(SENTUH, "-ml-2 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900")}>
            {memproses ? <Spinner aria-hidden="true" /> : <SlidersHorizontal aria-hidden="true" />} Sesuaikan dosis<span className="sr-only"> {obat.nama}</span>
          </Button>
          <p role="alert" className="text-[11px] text-rose-800 empty:hidden">{galatSalin}</p>
        </div>
        <PilihanIsian
          judul={<span className="sr-only">Keputusan untuk {obat.nama}</span>}
          opsi={OPSI}
          nilai={keputusan}
          onUbah={(pilihan) => onUbah({ ...nilai, keputusan: pilihan })}
          galat={galat}
          kolom="grid-cols-3"
        />
      </div>
      {keputusan && keputusan !== "Lanjut" && (
        <div className="grid gap-2 @lg:grid-cols-[13rem_minmax(0,1fr)]">
          {keputusan === "Stop" && (
            <Select value={alasan ?? ""} onValueChange={(v) => onUbah({ ...nilai, alasan: v as AlasanHenti })}>
              <SelectTrigger size="sm" aria-label={`Alasan ${obat.nama} berhenti`} aria-invalid={(galat && !alasan) || undefined} className="w-full bg-white text-xs">
                <SelectValue placeholder="Pilih alasan" />
              </SelectTrigger>
              <SelectContent data-accent="emerald" position="popper">
                {ALASAN_STOP.map((a) => <SelectItem key={a} value={a} className="text-xs">{LABEL_HENTI[a]}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Input
            aria-label={`${CATATAN[keputusan]}, ${obat.nama}`}
            placeholder={CATATAN[keputusan]}
            maxLength={MAKS_CATATAN}
            value={catatan}
            onChange={(e) => onUbah({ ...nilai, catatan: e.target.value })}
            className={cn("h-8 bg-white text-xs md:text-xs", keputusan === "Tunda" && "@lg:col-span-2")}
          />
        </div>
      )}
    </BagianMedan>
  );
}
