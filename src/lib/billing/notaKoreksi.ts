import { totalTagihan, type PenyesuaianTagihan } from "./hitungTagihan";

export interface BarisFinal {
  sourceRef: string;
  nama: string;
  kategori: string;
  satuan: string;
  qty: number;
  bersih: number;
}

export interface ObatKembali {
  sourceRef: string;
  jumlah: number;
  masihDitagih: number;
  sudahDikoreksi: number;
}

export interface BarisKoreksi extends Omit<BarisFinal, "bersih"> {
  nilai: number;
}

interface TagihanFinal {
  subtotal: number;
  penyesuaian: PenyesuaianTagihan;
  sisa: number;
}

export function susunKoreksi(
  baris: readonly BarisFinal[], kembali: readonly ObatKembali[], { subtotal, penyesuaian, sisa }: TagihanFinal,
): BarisKoreksi[] {
  const porsi = subtotal > 0 ? (totalTagihan(subtotal, penyesuaian) - penyesuaian.materai) / subtotal : 0;
  let batas = sisa;
  return kembali.flatMap(({ sourceRef, jumlah, masihDitagih, sudahDikoreksi }) => {
    const asal = baris.find((b) => b.sourceRef === sourceRef);
    if (!asal) return [];
    const { bersih, ...identitas } = asal;
    const qty = Math.min(jumlah, asal.qty - masihDitagih - sudahDikoreksi);
    if (qty <= 0) return [];
    const nilaiSampai = (banyak: number) => Math.round((bersih * porsi * banyak) / asal.qty);
    const nilai = Math.min(nilaiSampai(sudahDikoreksi + qty) - nilaiSampai(sudahDikoreksi), batas);
    batas -= nilai;
    return [{ ...identitas, qty, nilai }];
  });
}
