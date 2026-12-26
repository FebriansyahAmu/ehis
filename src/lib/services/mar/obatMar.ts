import type * as resepDal from "@/lib/dal/resep/resepDal";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import { labelHenti, resepBerlaku, sudahDiserahkan } from "@/lib/resep/henti";
import type { AkhirObatDTO, MarObatDTO } from "@/lib/schemas/mar/mar";
import type { AcuanObat } from "@/lib/services/obat/acuanObatService";
import type { BatasObat, PenilaiBatas } from "@/lib/services/obat/batasObatService";
import { toInstruksiDTO } from "@/lib/services/resep/resepDto";
import { rsJamDinding } from "@/lib/time/rsTime";

type ResepMar = Awaited<ReturnType<typeof resepDal.listUntukMar>>[number];
type ItemMar = ResepMar["items"][number];

export interface AcuanMar {
  kini: Date;
  acuan: ReadonlyMap<string, AcuanObat>;
  nilaiBatas: PenilaiBatas;
}

const SATUAN_UMUM = "unit";

function akhirObat(
  { status, updatedAt, telaahs: [telaah] }: ResepMar, i: ItemMar, batas: BatasObat | null, kini: Date,
): AkhirObatDTO | undefined {
  if (i.dihentikanAt) {
    const alasan = [labelHenti(i.alasanHenti), i.catatanHenti].filter(Boolean).join(", ");
    return { pada: rsJamDinding(i.dihentikanAt), sebab: "Dihentikan", oleh: i.dihentikanOleh ?? undefined, alasan };
  }
  if (resepBerlaku(status)) {
    return batas?.otomatis && batas.sampai <= kini ? { pada: rsJamDinding(batas.sampai), sebab: "LewatDurasi" } : undefined;
  }
  if (telaah?.hasil !== "Dikembalikan") return { pada: rsJamDinding(updatedAt), sebab: "Dibatalkan" };
  return {
    pada: rsJamDinding(telaah.createdAt),
    sebab: "Dikembalikan",
    oleh: telaah.apoteker,
    alasan: telaah.alasanKembali ?? undefined,
  };
}

function toObatDTO(order: ResepMar, i: ItemMar, { kini, acuan, nilaiBatas }: AcuanMar): MarObatDTO {
  const batas = nilaiBatas(i, order.createdAt);
  return {
    id: i.id,
    resepId: order.id,
    kodeObat: i.kodeObat,
    namaObat: i.namaObat,
    dosis: i.dosis ?? "",
    rute: i.rute ?? "",
    signa: i.signa ?? "",
    satuan: acuan.get(i.kodeObat)?.satuan?.toLowerCase() ?? SATUAN_UMUM,
    isHAM: i.isHAM,
    narkotika: narkotikaPsikotropika(i.kategori),
    durasiHari: i.durasiHari,
    dipesan: rsJamDinding(order.createdAt),
    statusResep: order.status,
    diserahkan: sudahDiserahkan(order.status) ? rsJamDinding(order.dispensings[0]?.createdAt ?? order.updatedAt) : undefined,
    batas: batas ? { sampai: rsJamDinding(batas.sampai), otomatis: batas.otomatis } : undefined,
    akhir: akhirObat(order, i, batas, kini),
    instruksi: i.instruksi.map(toInstruksiDTO),
  };
}

export const susunObatMar = (resep: ResepMar[], acuan: AcuanMar): MarObatDTO[] =>
  resep.flatMap((order) => order.items.map((i) => toObatDTO(order, i, acuan)));

export const tampilDiMar = ({ id, statusResep, akhir }: MarObatDTO, tercatat: ReadonlySet<string>): boolean =>
  statusResep !== "Dibatalkan" || akhir?.sebab === "Dihentikan" || tercatat.has(id);
