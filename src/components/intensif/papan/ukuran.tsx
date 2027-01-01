import { NADA_TEKS } from "@/components/shared/medical-records/ttv/nadaVital";
import type { PasienIntensifDTO, UkuranPapan } from "@/lib/schemas/intensif/papan";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

type TandaVital = NonNullable<PasienIntensifDTO["tandaVital"]>;

export const UKURAN = [
  { label: "MAP", satuan: "mmHg", nilai: ({ map }: TandaVital) => map },
  { label: "SpO₂", satuan: "%", nilai: ({ spo2 }: TandaVital) => spo2 },
] as const;

export function NilaiUkuran({ ukuran, satuan, terakhir }: { ukuran: UkuranPapan | null; satuan: string; terakhir?: string }) {
  if (!ukuran) return <span className="text-xs font-normal text-slate-500">Belum diukur</span>;
  const { nilai, alasan, waktu, luar } = ukuran;
  return (
    <>
      {nilai && <><span className={cn(luar && NADA_TEKS[luar.tingkat])}>{nilai}</span>{" "}</>}
      <span className={nilai ? "text-[11px] font-normal text-slate-500" : "text-xs font-normal text-slate-600"}>
        {nilai ? satuan : alasan}
        {waktu !== terakhir && <>, <time dateTime={waktu}>{waktuSingkat(waktu)}</time></>}
      </span>
      {luar && <span className={cn("block text-[11px] leading-snug", NADA_TEKS[luar.tingkat])}>{luar.ket}</span>}
    </>
  );
}
