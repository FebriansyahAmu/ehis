import { pasangPerubahan, type IsianBerdasar } from "@/lib/draf/gabungIsian";

export interface BarisOrder {
  id: string;
}

export interface IsianOrder<B extends BarisOrder> {
  items: B[];
  catatan: string;
}

export interface IsianPemeriksaan<B extends BarisOrder> extends IsianOrder<B> {
  prioritas: "Rutin" | "Cito";
}

export function pasangOrder<T extends IsianOrder<BarisOrder>>(isi: IsianBerdasar<T>, terbaru: T): T {
  const asal = new Set(isi.dasar.items.map((b) => b.id));
  const tambahan = isi.isian.items.filter((b) => !asal.has(b.id));
  return { ...pasangPerubahan(isi, terbaru), items: [...terbaru.items, ...tambahan] };
}

export function tambahBaru<B>(lama: readonly B[], baru: readonly B[], kunci: (baris: B) => string): B[] {
  const semua = new Map(lama.map((b) => [kunci(b), b]));
  baru.forEach((b) => {
    if (!semua.has(kunci(b))) semua.set(kunci(b), b);
  });
  return [...semua.values()];
}
