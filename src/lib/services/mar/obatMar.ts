import type * as resepDal from "@/lib/dal/resep/resepDal";
import { labelHenti, resepBerlaku, sudahDiserahkan } from "@/lib/resep/henti";
import type { AkhirObatDTO, MarObatDTO } from "@/lib/schemas/mar/mar";
import { rsJamDinding } from "@/lib/time/rsTime";

type ResepMar = Awaited<ReturnType<typeof resepDal.listUntukMar>>[number];
type ItemMar = ResepMar["items"][number];

function akhirObat({ status, updatedAt, telaahs: [telaah] }: ResepMar, i: ItemMar): AkhirObatDTO | undefined {
  if (i.dihentikanAt) {
    const alasan = [labelHenti(i.alasanHenti), i.catatanHenti].filter(Boolean).join(", ");
    return { pada: rsJamDinding(i.dihentikanAt), sebab: "Dihentikan", oleh: i.dihentikanOleh ?? undefined, alasan };
  }
  if (resepBerlaku(status)) return undefined;
  if (telaah?.hasil !== "Dikembalikan") return { pada: rsJamDinding(updatedAt), sebab: "Dibatalkan" };
  return {
    pada: rsJamDinding(telaah.createdAt),
    sebab: "Dikembalikan",
    oleh: telaah.apoteker,
    alasan: telaah.alasanKembali ?? undefined,
  };
}

const toObatDTO = (order: ResepMar, i: ItemMar): MarObatDTO => ({
  id: i.id,
  kodeObat: i.kodeObat,
  namaObat: i.namaObat,
  dosis: i.dosis ?? "",
  rute: i.rute ?? "",
  signa: i.signa ?? "",
  isHAM: i.isHAM,
  durasiHari: i.durasiHari,
  dipesan: rsJamDinding(order.createdAt),
  statusResep: order.status,
  diserahkan: sudahDiserahkan(order.status) ? rsJamDinding(order.dispensings[0]?.createdAt ?? order.updatedAt) : undefined,
  akhir: akhirObat(order, i),
});

export const susunObatMar = (resep: ResepMar[]): MarObatDTO[] => resep.flatMap((order) => order.items.map((i) => toObatDTO(order, i)));

export const tampilDiMar = ({ id, statusResep, akhir }: MarObatDTO, tercatat: ReadonlySet<string>): boolean =>
  statusResep !== "Dibatalkan" || akhir?.sebab === "Dihentikan" || tercatat.has(id);
