import type { PasienIntensifDTO } from "@/lib/schemas/intensif/papan";

type TandaVital = NonNullable<PasienIntensifDTO["tandaVital"]>;

export const UKURAN = [
  { label: "MAP", satuan: "mmHg", nilai: ({ map }: TandaVital) => map },
  { label: "SpO₂", satuan: "%", nilai: ({ spo2 }: TandaVital) => (spo2 > 0 ? spo2 : null) },
] as const;

export function NilaiUkuran({ nilai, satuan }: { nilai: number | null; satuan: string }) {
  if (nilai === null) return <span className="text-xs font-normal text-slate-500">Belum diukur</span>;
  return <>{nilai} <span className="text-[11px] font-normal text-slate-500">{satuan}</span></>;
}
