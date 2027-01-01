import { galatRentang, UKURAN_SASARAN, type Sasaran } from "./sasaran";

export interface RencanaDiisi {
  jedaMenit: number | null;
  sasaran: Sasaran;
}

export type GalatRencana = Readonly<Record<string, string>>;

export function periksaRencana({ jedaMenit, sasaran }: RencanaDiisi, { beroksigen, adaRencana }: { beroksigen: boolean; adaRencana: boolean }): GalatRencana {
  const galat = UKURAN_SASARAN.flatMap((ukuran) => {
    const rentang = sasaran[ukuran];
    const pesan = rentang && galatRentang(ukuran, rentang);
    return pesan ? [[ukuran, pesan]] : [];
  });
  if (galat.length > 0) return Object.fromEntries(galat);
  if (beroksigen && sasaran.spo2) return { spo2: "Sasaran SpO₂ sudah ada di instruksi oksigen" };
  const kosong = jedaMenit === null && UKURAN_SASARAN.every((ukuran) => sasaran[ukuran] === null);
  return kosong && !adaRencana ? { jedaMenit: "Pilih jedanya, atau isi salah satu sasaran" } : {};
}
