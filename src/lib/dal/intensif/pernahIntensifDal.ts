import { db, type Tx } from "@/lib/db/prisma";
import { JENIS_INTENSIF } from "@/lib/ruangan/jenisRuangan";

const INTENSIF = { in: [...JENIS_INTENSIF] };

export async function pernahPindahIntensif(kunjunganId: string, tx?: Tx): Promise<boolean> {
  const pindah = await db(tx).mutasi.findFirst({
    where: {
      status: "Selesai",
      OR: [{ dariKelas: INTENSIF }, { keKelas: INTENSIF }],
      kunjungan: { OR: [{ id: kunjunganId }, { spriRiwayat: { some: { riKunjunganId: kunjunganId, status: "Dikonsumsi", deletedAt: null } } }] },
    },
    select: { id: true },
  });
  return pindah !== null;
}
