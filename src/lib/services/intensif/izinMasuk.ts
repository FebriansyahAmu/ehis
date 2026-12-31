import { listJawaban } from "@/lib/dal/intensif/penilaianIntensifDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { perluJawaban } from "@/lib/intensif/jawaban";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import { jawabanUntuk } from "./jawabanDto";

interface Kedatangan {
  kunjunganId: string;
  mutasiId: string | null;
  dariKelas: string | null;
  keKelas: string | null;
}

export async function pastikanDiterimaIntensif({ kunjunganId, mutasiId, dariKelas, keKelas }: Kedatangan, tx: Tx): Promise<void> {
  if (!perluJawaban(dariKelas, keKelas)) return;
  const jawaban = jawabanUntuk(await listJawaban([kunjunganId], tx), { kunjunganId, mutasiId });
  if (jawaban?.jawaban === "Terima") return;
  const tujuan = LABEL_KELAS[keKelas];
  throw Errors.forbiddenState(jawaban
    ? `${tujuan} menunda permintaan ini: ${jawaban.alasan}. Tunggu sampai ${tujuan} menerimanya.`
    : `${tujuan} belum menjawab permintaan ini. Petugas ${tujuan} menerimanya di menu Perawatan Intensif, bagian Menunggu masuk.`);
}
