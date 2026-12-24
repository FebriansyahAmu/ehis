import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { Button } from "@/components/ui/button";
import { tambahHari } from "@/lib/sep/pulangSep";
import { SENTUH } from "./antreanUi";

export function PilihHari({
  tanggal,
  hariIni,
  maks = hariIni,
  onPilih,
}: {
  tanggal: string;
  hariIni: string;
  maks?: string;
  onPilih: (tanggal: string) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-label="Tanggal antrean" className="flex flex-wrap items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className={SENTUH}
        aria-label="Hari sebelumnya"
        onClick={() => onPilih(tambahHari(tanggal, -1))}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <PilihTanggal id={id} value={tanggal} onChange={onPilih} max={maks} hariIni={hariIni} className="w-auto" />
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className={SENTUH}
        aria-label="Hari berikutnya"
        disabled={tanggal >= maks}
        onClick={() => onPilih(tambahHari(tanggal, 1))}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
      {tanggal !== hariIni && (
        <Button type="button" variant="ghost" size="xs" className={SENTUH} onClick={() => onPilih(hariIni)}>
          Hari ini
        </Button>
      )}
    </div>
  );
}
