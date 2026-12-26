import * as defaultDal from "@/lib/dal/farmasi/lacakBatchDal";
import { Errors } from "@/lib/errors/appError";
import {
  MAKS_BATCH, MAKS_PENERIMA, type BatchDitemukanDTO, type CariBatchQuery, type LacakBatchDTO, type PenerimaBatchDTO, type PenerimaBatchQuery,
} from "@/lib/schemas/farmasi/lacakBatch";

const toPenerimaDTO = (p: defaultDal.Penerima): PenerimaBatchDTO => ({
  kunjunganId: p.kunjunganId,
  noRM: p.noRM,
  nama: p.nama,
  noHp: p.noHp,
  unit: p.unit,
  ruangan: p.ruangan,
  dilayani: p.status === "InService",
  jumlah: p.jumlah,
  kembali: p.kembali,
  pertama: p.pertama.toISOString(),
  terakhir: p.terakhir.toISOString(),
  asal: p.asal,
  perkiraan: p.perkiraan,
  resepId: p.resepId,
});

export function makeLacakBatchService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  const cari = ({ q }: CariBatchQuery): Promise<BatchDitemukanDTO[]> => dal.cariBatch(q, MAKS_BATCH);

  async function penerima({ batchNo: tertulis, ...barang }: PenerimaBatchQuery): Promise<LacakBatchDTO> {
    const batchNo = tertulis.toUpperCase();
    const [katalog, batch] = await Promise.all([dal.findKode(barang), dal.listBatch(barang, batchNo)]);
    if (!katalog) throw Errors.notFound("Obat atau BMHP ini tidak ada di katalog");
    const kodeObat = barang.jenis === "Obat" && katalog.kode ? katalog.kode : null;
    const daftar = await dal.listPenerima({ kodeObat, batchIds: batch.map((b) => b.id), batchNo }, MAKS_PENERIMA);
    return {
      penerima: daftar.map(toPenerimaDTO),
      total: daftar[0]?.total ?? 0,
      sisa: batch.filter((b) => b.jumlah > 0).map(({ lokasi, jumlah }) => ({ lokasi, jumlah })),
    };
  }

  return { cari, penerima };
}

export const lacakBatchService = makeLacakBatchService();
