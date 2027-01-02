import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { Button } from "@/components/ui/button";
import { tambahHari } from "@/lib/sep/pulangSep";
import { SENTUH } from "./antreanUi";

export function PilihHari({
  label = "Tanggal antrean",
  tanggal,
  hariIni,
  min,
  maks = hariIni,
  onPilih,
}: {
  label?: string;
  tanggal: string;
  hariIni: string;
  min?: string;
  maks?: string;
  onPilih: (tanggal: string) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className={SENTUH}
        aria-label="Hari sebelumnya"
        disabled={min !== undefined && tanggal <= min}
        onClick={() => onPilih(tambahHari(tanggal, -1))}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <PilihTanggal id={id} value={tanggal} onChange={onPilih} min={min} max={maks} hariIni={hariIni} className="w-auto" />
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
      {tanggal !== hariIni && hariIni <= maks && (
        <Button type="button" variant="ghost" size="xs" className={SENTUH} onClick={() => onPilih(hariIni)}>
          Hari ini
        </Button>
      )}
    </div>
  );
}
