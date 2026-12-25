import type { TitikTrenDTO, TrenLabDTO, TrenParameterDTO } from "@/lib/schemas/lab/trenLab";

export interface NilaiTren {
  kodeTes: string;
  nama: string;
  kategori: string;
  nilai: string | null;
  satuan: string;
  rujukanStr: string;
  nilaiMin: number | null;
  nilaiMax: number | null;
  flag: string | null;
}

export interface OrderTren {
  id: string;
  noOrder: string;
  waktu: string;
  divalidasi: boolean;
  nilai: NilaiTren[];
}

export interface NilaiSebelumnya {
  nilai: string;
  waktu: string;
  noOrder: string;
}

export const kunciParameter = (kodeTes: string, nama: string): string => `${kodeTes}:${nama.trim().toLowerCase()}`;

export function susunTren(orders: readonly OrderTren[]): TrenParameterDTO[] {
  const peta = new Map<string, TrenParameterDTO>();
  const urut = [...orders].sort((a, b) => a.waktu.localeCompare(b.waktu));
  for (const order of urut) {
    for (const baris of order.nilai) {
      if (!baris.nilai?.trim()) continue;
      const kunci = kunciParameter(baris.kodeTes, baris.nama);
      const titik: TitikTrenDTO = {
        labOrderId: order.id,
        noOrder: order.noOrder,
        waktu: order.waktu,
        nilai: baris.nilai,
        flag: baris.flag as TitikTrenDTO["flag"],
        divalidasi: order.divalidasi,
      };
      const { nama, kategori, satuan, rujukanStr: rujukan, nilaiMin, nilaiMax } = baris;
      peta.set(kunci, { kunci, nama, kategori, satuan, rujukan, nilaiMin, nilaiMax, titik: [...(peta.get(kunci)?.titik ?? []), titik] });
    }
  }
  return [...peta.values()];
}

export function nilaiSebelumnya(tren: Omit<TrenLabDTO, "kunjunganId">): ReadonlyMap<string, NilaiSebelumnya> {
  const peta = new Map<string, NilaiSebelumnya>();
  for (const { kunci, titik } of tren.parameter) {
    const lalu = titik.filter((t) => t.labOrderId !== tren.labOrderId && t.waktu < tren.waktu).at(-1);
    if (lalu) peta.set(kunci, { nilai: lalu.nilai, waktu: lalu.waktu, noOrder: lalu.noOrder });
  }
  return peta;
}
