import type { MasaIntensif } from "@/lib/intensif/masuk";
import type { MasaPemberian } from "@/lib/terapi/aturanTerapi";
import type { RentangTarget } from "@/lib/vital/oksigen";
import { TANPA_SASARAN, type Sasaran } from "./sasaran";

export const AKSI_RENCANA = ["Tetapkan", "Percepat", "Kembalikan"] as const;
export type AksiRencana = (typeof AKSI_RENCANA)[number];

export interface RencanaTercatat {
  aksi: AksiRencana;
  sasaran: Sasaran;
  pada: Date;
}

export interface TargetOksigen {
  sejakAt: Date;
  sampaiAt: Date | null;
  rentang: RentangTarget;
  diberikan: readonly MasaPemberian[];
}

const mencakup = (mulai: Date, akhir: Date | null, waktu: Date): boolean => mulai <= waktu && (akhir === null || waktu < akhir);

const selamaMasa = <T extends { pada: Date }>(rencana: readonly T[], masa: readonly MasaIntensif[], waktu: Date): T[] => {
  const kini = masa.find(({ masukAt, keluarAt }) => mencakup(masukAt, keluarAt, waktu));
  return kini ? rencana.filter(({ pada }) => mencakup(kini.masukAt, kini.keluarAt, pada)) : [];
};

export const rencanaPada = <T extends { pada: Date }>(rencana: readonly T[], masa: readonly MasaIntensif[], waktu: Date): T | null =>
  selamaMasa(rencana, masa, waktu).findLast(({ pada }) => pada <= waktu) ?? null;

export function oksigenPada(oksigen: readonly TargetOksigen[], waktu: Date): RentangTarget | null {
  const instruksi = oksigen.findLast(({ sejakAt, sampaiAt }) => mencakup(sejakAt, sampaiAt, waktu));
  if (!instruksi) return null;
  const { rentang, diberikan } = instruksi;
  return diberikan.some(({ mulaiAt, lepasAt }) => mencakup(mulaiAt, lepasAt, waktu)) ? rentang : { ...rentang, maks: null };
}

export interface BahanSasaran {
  rencana: readonly RencanaTercatat[];
  masa: readonly MasaIntensif[];
  oksigen: readonly TargetOksigen[];
}

export function sasaranPada({ rencana, masa, oksigen }: BahanSasaran, waktu: Date): Sasaran {
  const ditetapkan = selamaMasa(rencana, masa, waktu).filter(({ aksi }) => aksi === "Tetapkan");
  const { sasaran } = ditetapkan.findLast(({ pada }) => pada <= waktu) ?? ditetapkan[0] ?? { sasaran: TANPA_SASARAN };
  return { ...sasaran, spo2: oksigenPada(oksigen, waktu) ?? sasaran.spo2 };
}
