import type * as matriksDal from "@/lib/dal/master/matriks/matriksDal";
import type { JenisBaris } from "@/lib/master/matriks/jenis";
import { tandaBmhp, tandaObat } from "@/lib/master/matriks/tanda";
import type { BarisMatriksDTO } from "@/lib/schemas/master/matriks/matriks";

export type MatriksDal = typeof matriksDal;

interface SumberBaris {
  sebutan: string;
  ditolak: string;
  muat: (dal: MatriksDal) => Promise<BarisMatriksDTO[]>;
}

const idRuangan = (tautan: readonly { locationId: string }[]): string[] => tautan.map(({ locationId }) => locationId);

const gabung = (...bagian: (string | null)[]): string | null => bagian.filter(Boolean).join(" · ") || null;

export const SUMBER: Record<JenisBaris, SumberBaris> = {
  tindakan: {
    sebutan: "Tindakan",
    ditolak: "tidak dikerjakan di",
    muat: async (dal) =>
      (await dal.listTindakan()).map(({ id, kode, nama, kategori, kompleksitas, layanan }) => ({
        id, jenis: "tindakan", kode, nama, kategori, keterangan: kompleksitas, tanda: [], ruanganIds: idRuangan(layanan),
      })),
  },
  lab: {
    sebutan: "Pemeriksaan laboratorium",
    ditolak: "tidak dikerjakan di",
    muat: async (dal) =>
      (await dal.listLab()).map(({ id, kode, nama, kategori, layananUnits }) => ({
        id, jenis: "lab", kode, nama, kategori: "Laboratorium", keterangan: kategori, tanda: [], ruanganIds: idRuangan(layananUnits),
      })),
  },
  rad: {
    sebutan: "Pemeriksaan radiologi",
    ditolak: "tidak dikerjakan di",
    muat: async (dal) =>
      (await dal.listRadiologi()).map(({ id, kode, nama, modalitas, layananUnits }) => ({
        id, jenis: "rad", kode, nama, kategori: "Radiologi", keterangan: modalitas, tanda: [], ruanganIds: idRuangan(layananUnits),
      })),
  },
  obat: {
    sebutan: "Obat",
    ditolak: "tidak disiapkan di",
    muat: async (dal) =>
      (await dal.listObat()).map(({ id, kode, namaGenerik, namaDagang, kategori, bentuk, kekuatan, formularium, ...sifat }) => ({
        id, jenis: "obat", kode, nama: namaGenerik, kategori,
        keterangan: gabung(`${bentuk} ${kekuatan}`.trim(), namaDagang),
        tanda: tandaObat(sifat), ruanganIds: idRuangan(formularium),
      })),
  },
  bmhp: {
    sebutan: "BMHP",
    ditolak: "tidak disiapkan di",
    muat: async (dal) =>
      (await dal.listBmhp()).map(({ id, kode, nama, merek, kategori, ukuran, satuan, formularium, ...sifat }) => ({
        id, jenis: "bmhp", kode, nama, kategori, keterangan: gabung(ukuran, satuan, merek), tanda: tandaBmhp(sifat), ruanganIds: idRuangan(formularium),
      })),
  },
};
