import { resepBerlaku, sudahDiserahkan, tahapFarmasi } from "@/lib/resep/henti";
import { menungguDokter } from "@/lib/resep/instruksi";
import { hariKe, kodeGanda, tahapDurasi, type TahapDurasi } from "@/lib/resep/obatBerjalan";
import type { InstruksiObatDTO, ResepItemDTO, ResepOrderDTO } from "@/lib/schemas/resep/resep";

export interface ObatPasien {
  resepId: string;
  penulis: string;
  diserahkan: boolean;
  tahap: string;
  hari: number;
  tahapBatas: TahapDurasi;
  ganda: boolean;
  item: ResepItemDTO;
}

export interface InstruksiMenunggu {
  obat: ObatPasien;
  instruksi: InstruksiObatDTO;
}

const MENIT_MS = 60_000;

export function susunBerjalan(resep: readonly ResepOrderDTO[], kini: number): { berjalan: ObatPasien[]; dihentikan: ObatPasien[] } {
  const rawat = resep.filter((o) => !o.isObatPulang);
  const aktif = rawat.filter((o) => resepBerlaku(o.status));
  const ganda = kodeGanda(aktif.flatMap((o) => o.items.filter((i) => !i.henti)));
  const obat = rawat.flatMap((o) => o.items.map((item): ObatPasien => ({
    resepId: o.id,
    penulis: o.penulis,
    diserahkan: sudahDiserahkan(o.status),
    tahap: tahapFarmasi(o.status),
    hari: hariKe((kini - Date.parse(o.createdAt)) / MENIT_MS),
    tahapBatas: tahapDurasi(item.batas?.sampai, kini),
    ganda: ganda.has(item.kodeObat),
    item,
  })));
  const berlaku = new Set(aktif.map((o) => o.id));
  return {
    berjalan: obat.filter(({ item, resepId }) => !item.henti && berlaku.has(resepId)),
    dihentikan: obat.filter(({ item }) => item.henti),
  };
}

export const instruksiMenunggu = (obat: readonly ObatPasien[], pegawaiId: string | null | undefined): InstruksiMenunggu[] =>
  obat.flatMap((o) => o.item.instruksi.filter((i) => menungguDokter(i, pegawaiId)).map((instruksi) => ({ obat: o, instruksi })));
