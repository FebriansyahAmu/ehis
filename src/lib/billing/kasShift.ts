import { rupiah } from "./uangPasien";

export interface KasShift {
  bukaSaldoAwal: number;
  totalByMetode: { Tunai: number };
  totalRefundTunai: number;
}

export const kasSeharusnya = ({ bukaSaldoAwal, totalByMetode, totalRefundTunai }: KasShift): number =>
  bukaSaldoAwal + totalByMetode.Tunai - totalRefundTunai;

const CATATAN_TERPENDEK = 5;

export function galatSelisih(selisih: number, catatan = ""): string | null {
  if (selisih === 0 || catatan.trim().length >= CATATAN_TERPENDEK) return null;
  return `Uang di laci ${selisih > 0 ? "lebih" : "kurang"} ${rupiah(Math.abs(selisih))}. Jelaskan di catatan, minimal ${CATATAN_TERPENDEK} huruf`;
}
