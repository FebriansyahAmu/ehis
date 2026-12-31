import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { useSaat } from "@/hooks/useSaat";
import type { PenilaianIntensifDTO } from "@/lib/schemas/intensif/penilaian";
import { cn } from "@/lib/ui/utils";
import { lewatWaktu } from "../kriteria/isianPenilaian";
import { BarisRiwayat } from "../kriteria/RiwayatPenilaian";

export function PenilaianTerakhir({ penilaian }: { penilaian: PenilaianIntensifDTO }) {
  const saat = useSaat();
  return (
    <Card className={cn(KARTU, "min-w-0 overflow-hidden")}>
      <BarisRiwayat penilaian={penilaian} lewat={lewatWaktu(penilaian, saat)} />
    </Card>
  );
}
