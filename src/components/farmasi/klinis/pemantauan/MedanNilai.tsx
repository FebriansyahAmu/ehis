import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { tulisTarget } from "@/lib/farmasi/klinis/aturan";
import { BATAS_KLINIS, type HasilPemantauanDTO, type ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import { LencanaPosisi } from "./LencanaPosisi";
import { TawaranHasil } from "./TawaranHasil";

export function MedanNilai({ id, parameter, nilai, terakhir, onUbah }: {
  id: string;
  parameter: ParameterPantau;
  nilai: string;
  terakhir: HasilPemantauanDTO | null;
  onUbah: (nilai: string) => void;
}) {
  const { nama, satuan } = parameter;
  const tawaran = terakhir?.hasil.find((h) => h.parameter === parameter.id);
  return (
    <Medan
      id={id}
      label={satuan ? `${nama} (${satuan})` : nama}
      ket={<span className="flex flex-wrap gap-x-2">Target {tulisTarget(parameter)}<LencanaPosisi nilai={nilai} parameter={parameter} /></span>}
    >
      {(atribut) => (
        <>
          <Input {...atribut} maxLength={BATAS_KLINIS.nilai} value={nilai} onChange={(e) => onUbah(e.target.value)} className="h-8 text-xs tabular-nums md:text-xs" />
          {terakhir && tawaran && <TawaranHasil hasil={tawaran} tertulis={nilai} sebelumDatang={tawaran.waktu < terakhir.datang} onPakai={onUbah} />}
        </>
      )}
    </Medan>
  );
}
