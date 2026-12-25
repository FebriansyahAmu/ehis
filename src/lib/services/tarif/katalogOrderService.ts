import * as defaultDal from "@/lib/dal/tarif/hargaLayananDal";
import { Errors } from "@/lib/errors/appError";
import { namaObatResep } from "@/lib/resep/namaObat";
import { tarifTerpakai, urutanTarif, type JenisLayanan, type KunciTarif, type KunjunganBertarif, type TarifRuangan } from "./kunciTarif";

type Id = string | null | undefined;

const unik = (nilai: readonly Id[]): string[] => [...new Set(nilai.filter((v): v is string => !!v))];

const bertarif = <T extends { tarif: TarifRuangan[] }>({ tarif, ...isi }: T, urutan: readonly KunciTarif[]) => ({
  ...isi,
  tarif: tarifTerpakai(tarif, urutan),
});

const berharga = <T extends { hargaSatuan: number }>({ hargaSatuan, ...isi }: T) => ({ ...isi, harga: hargaSatuan || null });

function pencari<T extends { id: string }>(katalog: readonly T[]) {
  const menurutId = new Map(katalog.map((k) => [k.id, k]));
  return (id: Id, nama: string): T | null => {
    if (!id) return null;
    const ketemu = menurutId.get(id);
    if (!ketemu) throw Errors.validation(`${nama} sudah tidak ada di katalog. Hapus dari daftar, lalu kirim lagi.`);
    return ketemu;
  };
}

export function makeKatalogOrderService(dal: typeof defaultDal = defaultDal) {
  async function layanan<T extends { id: string; tarif: TarifRuangan[] }>(
    muat: (ids: string[], urutan: KunciTarif[]) => Promise<T[]>,
    kunjungan: KunjunganBertarif,
    jenis: JenisLayanan,
    ids: readonly Id[],
  ) {
    const urutan = urutanTarif(kunjungan, jenis);
    const katalog = await muat(unik(ids), urutan);
    return pencari(katalog.map((k) => bertarif(k, urutan)));
  }

  return {
    lab: (kunjungan: KunjunganBertarif, ids: readonly Id[]) => layanan((i, u) => dal.listLab(i, u), kunjungan, "penunjang", ids),
    rad: (kunjungan: KunjunganBertarif, ids: readonly Id[]) => layanan((i, u) => dal.listRad(i, u), kunjungan, "penunjang", ids),
    tindakan: (kunjungan: KunjunganBertarif, ids: readonly Id[]) => layanan((i, u) => dal.listTindakan(i, u), kunjungan, "tindakan", ids),

    async bmhp(ids: readonly Id[]) {
      return pencari((await dal.listBmhp(unik(ids))).map(berharga));
    },

    async obat(kode: readonly Id[]) {
      const katalog = await dal.listObat(unik(kode));
      return pencari(katalog.map((o) => ({ ...berharga(o), id: o.kode, nama: namaObatResep(o) })));
    },
  };
}

export const katalogOrderService = makeKatalogOrderService();
