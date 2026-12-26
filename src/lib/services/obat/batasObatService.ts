import * as rsProfilDal from "@/lib/dal/master/rsProfilDal";
import type { Tx } from "@/lib/db/prisma";
import { batasDurasi, BERHENTI_BAWAAN, berhentiOtomatis } from "@/lib/resep/obatBerjalan";
import { acuanObatService, type AcuanObat } from "./acuanObatService";

interface ObatBerbatas {
  kodeObat: string;
  kategori: string;
  isHAM: boolean;
  durasiHari: number;
  instruksi: readonly { jenis: string; berlakuSampai: Date | null }[];
}

export interface BatasObat {
  sampai: Date;
  otomatis: boolean;
}

export type PenilaiBatas = (obat: ObatBerbatas, dipesan: Date) => BatasObat | null;

export function susunPenilaiBatas(kebijakan: readonly string[], acuan: ReadonlyMap<string, Pick<AcuanObat, "kelompok">>): PenilaiBatas {
  return ({ kodeObat, kategori, isHAM, durasiHari, instruksi }, dipesan) => {
    const diperpanjang = instruksi.findLast((i) => i.jenis === "Lanjut")?.berlakuSampai;
    const sampai = batasDurasi(dipesan, durasiHari, diperpanjang);
    if (!sampai) return null;
    return { sampai, otomatis: berhentiOtomatis({ kategori, isHAM, kelompok: acuan.get(kodeObat)?.kelompok }, kebijakan) };
  };
}

export async function muatPenilaiBatas(acuan: ReadonlyMap<string, AcuanObat>, tx?: Tx): Promise<PenilaiBatas> {
  return susunPenilaiBatas(await rsProfilDal.obatBerhentiOtomatis(tx) ?? BERHENTI_BAWAAN, acuan);
}

export async function penilaiBatas(kodeObat: readonly string[], tx?: Tx): Promise<PenilaiBatas> {
  return muatPenilaiBatas(await acuanObatService.peta(kodeObat, tx), tx);
}
