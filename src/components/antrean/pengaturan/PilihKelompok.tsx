import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { KelompokPasien, type LayananLoket } from "@/lib/schemas/antrean/nilai";

const LABEL: Record<LayananLoket, string> = {
  Admisi: "Pasien baru dari anjungan",
  Farmasi: "Nomor untuk pasien",
};

export function PilihKelompok({
  layanan,
  nilai,
  terkunci = false,
  onGanti,
}: {
  layanan: LayananLoket;
  nilai: readonly KelompokPasien[];
  terkunci?: boolean;
  onGanti: (kelompok: KelompokPasien, pakai: boolean) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span id={id} className="text-muted-foreground">
        {LABEL[layanan]}
      </span>
      {KelompokPasien.options.map((kelompok) => (
        <label key={kelompok} className="flex cursor-pointer items-center gap-1.5 py-0.5 has-disabled:cursor-default">
          <Checkbox
            checked={nilai.includes(kelompok)}
            disabled={terkunci}
            onCheckedChange={(pakai) => onGanti(kelompok, pakai === true)}
          />
          {kelompok}
        </label>
      ))}
    </div>
  );
}
