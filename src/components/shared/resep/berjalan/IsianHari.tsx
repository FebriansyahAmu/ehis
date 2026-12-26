import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";

const PINTASAN = [1, 2, 3, 5, 7];
const HARI_MAKS = 30;

export const galatHari = (hari: string): string | null =>
  Number(hari) >= 1 && Number(hari) <= HARI_MAKS ? null : `Isi 1 sampai ${HARI_MAKS} hari`;

export function IsianHari({ id, hari, onUbah, galat, ket }: {
  id: string;
  hari: string;
  onUbah: (hari: string) => void;
  galat: string | null;
  ket?: string;
}) {
  return (
    <Medan id={id} label="Dilanjutkan berapa hari" galat={galat} ket={ket}>
      {(atribut) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="w-32"><InputAngka {...atribut} label="jumlah hari" min={1} value={hari} onChange={onUbah} /></div>
          {PINTASAN.map((n) => (
            <Button
              key={n}
              type="button"
              size="xs"
              variant="outline"
              aria-pressed={hari === String(n)}
              onClick={() => onUbah(String(n))}
              className={cn(SENTUH, "bg-white font-normal tabular-nums aria-pressed:border-emerald-600 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-900")}
            >
              {n} hari
            </Button>
          ))}
        </div>
      )}
    </Medan>
  );
}
