import { pilihLoket, type TujuanLoket } from "@/lib/antrean/aturan/loket";
import { awalHari, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { hitungDiLoket } from "@/lib/dal/antrean/antreanDal";
import { listCalonLoket } from "@/lib/dal/antrean/pengaturanDal";
import { listLoketDibuka } from "@/lib/dal/antrean/sesiLoketDal";
import type { Tx } from "@/lib/db/prisma";
import type { JenisPasien, LayananLoket } from "@/lib/schemas/antrean/nilai";

export interface PermintaanLoket extends TujuanLoket {
  layanan: LayananLoket;
  jenisPasien: JenisPasien;
  tanggal: string;
  kini: Date;
}

export interface LoketTerpilih {
  id: string;
  huruf: string;
}

export async function cariLoket(
  { layanan, jenisPasien, tanggal, kini, ...tujuan }: PermintaanLoket,
  tx: Tx,
): Promise<LoketTerpilih | null> {
  const calon = await listCalonLoket(layanan, tx);
  if (calon.length === 0) return null;
  const menunggu = await hitungDiLoket(tanggalDb(tanggal), tx);
  const dibuka = await listLoketDibuka(jenisPasien, awalHari(kini), tx);
  return pilihLoket(
    calon.map((l) => ({
      id: l.id,
      huruf: l.huruf,
      kelompok: l.pos.kelompokPasienBaru,
      poli: l.pos.poli.map((p) => p.poliId),
      menunggu: menunggu.get(l.id) ?? 0,
      buka: dibuka.has(l.id),
    })),
    tujuan,
  );
}
