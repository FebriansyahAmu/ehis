import { resepBerlaku, sudahDiserahkan, tahapFarmasi } from "@/lib/resep/henti";
import { hariKe, kodeGanda, lewatDurasi } from "@/lib/resep/obatBerjalan";
import type { ResepItemDTO, ResepOrderDTO } from "@/lib/schemas/resep/resep";

export interface ObatPasien {
  resepId: string;
  penulis: string;
  diserahkan: boolean;
  tahap: string;
  hari: number;
  lewat: boolean;
  ganda: boolean;
  item: ResepItemDTO;
}

const MENIT_MS = 60_000;

export function susunBerjalan(resep: readonly ResepOrderDTO[], kini: number): { berjalan: ObatPasien[]; dihentikan: ObatPasien[] } {
  const rawat = resep.filter((o) => !o.isObatPulang);
  const aktif = rawat.filter((o) => resepBerlaku(o.status));
  const ganda = kodeGanda(aktif.flatMap((o) => o.items.filter((i) => !i.henti)));
  const obat = rawat.flatMap((o) => {
    const umur = (kini - Date.parse(o.createdAt)) / MENIT_MS;
    return o.items.map((item): ObatPasien => ({
      resepId: o.id,
      penulis: o.penulis,
      diserahkan: sudahDiserahkan(o.status),
      tahap: tahapFarmasi(o.status),
      hari: hariKe(umur),
      lewat: lewatDurasi(umur, item.durasiHari),
      ganda: ganda.has(item.kodeObat),
      item,
    }));
  });
  const berlaku = new Set(aktif.map((o) => o.id));
  return {
    berjalan: obat.filter(({ item, resepId }) => !item.henti && berlaku.has(resepId)),
    dihentikan: obat.filter(({ item }) => item.henti),
  };
}
