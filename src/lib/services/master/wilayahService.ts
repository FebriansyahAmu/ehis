import * as defaultDal from "@/lib/dal/master/wilayahDal";
import { Errors } from "@/lib/errors/appError";
import { uraiCari } from "@/lib/master/wilayah/cari";
import { jalurKode, tingkatKode, TINGKAT_TERDALAM } from "@/lib/master/wilayah/kode";
import type {
  CariWilayahQuery,
  HasilCariWilayahDTO,
  IsiWilayahDTO,
  IsiWilayahQuery,
  JumlahTingkat,
  WilayahDTO,
  WilayahQuery,
} from "@/lib/schemas/master/wilayah";

export type WilayahDal = typeof defaultDal;

const BATAS_DAFTAR = 600;
const BATAS_ANAK = 1000;
const PER_TINGKAT = 8;
const SATU_TINGKAT = 50;

const toDTO = ({ kode, nama, level, parentKode, kodeFlat }: WilayahDTO): WilayahDTO => ({ kode, nama, level, parentKode, kodeFlat });

const susunJumlah = (baris: readonly { level: number; jumlah: number }[]): JumlahTingkat =>
  Object.fromEntries(baris.map(({ level, jumlah }) => [level, jumlah]));

export function makeWilayahService({ dal = defaultDal }: { dal?: WilayahDal } = {}) {
  async function list({ level, parentKode, ancestorsOf, limit = BATAS_DAFTAR }: WilayahQuery): Promise<WilayahDTO[]> {
    const baris = ancestorsOf
      ? await dal.findByKodes(jalurKode(ancestorsOf))
      : await dal.list({ level: level ?? (parentKode ? undefined : 1), parentKode, limit });
    return baris.map(toDTO);
  }

  async function isi({ induk }: IsiWilayahQuery): Promise<IsiWilayahDTO> {
    const [anak, turunan] = await Promise.all([list({ parentKode: induk, limit: BATAS_ANAK }), dal.hitungTurunan(induk)]);
    if (induk && anak.length === 0 && (await dal.findByKodes([induk])).length === 0) throw Errors.notFound("Wilayah tidak ditemukan");
    const punyaAnak = tingkatKode(induk ?? "") + 1 < TINGKAT_TERDALAM;
    const jumlahAnak = punyaAnak ? await dal.hitungAnak(anak.map(({ kode }) => kode)) : null;
    return {
      anak: anak.map((wilayah) => ({ ...wilayah, jumlahAnak: jumlahAnak?.get(wilayah.kode) ?? 0 })),
      jumlah: susunJumlah(turunan),
    };
  }

  async function cari({ q, tingkat, di }: CariWilayahQuery): Promise<HasilCariWilayahDTO> {
    const baris = await dal.cari({ syarat: uraiCari(q), di, tingkat, batas: tingkat ? SATU_TINGKAT : PER_TINGKAT });
    const tampil = tingkat ? baris.filter(({ level }) => level === tingkat) : baris;
    const leluhur = new Set(tampil.flatMap(({ kode }) => jalurKode(kode).slice(0, -1)));
    const nama = new Map((leluhur.size ? await dal.findByKodes([...leluhur]) : []).map((w) => [w.kode, w.nama]));
    return {
      hasil: tampil.map((wilayah) => ({
        ...toDTO(wilayah),
        jalur: jalurKode(wilayah.kode)
          .slice(0, -1)
          .reverse()
          .map((kode) => nama.get(kode) ?? kode),
      })),
      jumlah: susunJumlah(baris),
    };
  }

  return { list, isi, cari };
}

export const wilayahService = makeWilayahService();
