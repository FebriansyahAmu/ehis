// konfigurasiDal — konfigurasi singleton E-Klaim (C-S08) + peta tarif_rs (C-D03).

import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

const ID = "eklaim";

export type KonfigurasiRow = NonNullable<Awaited<ReturnType<typeof get>>>;
type DataKonfigurasi = Omit<Prisma.EklaimKonfigurasiUncheckedCreateInput, "id">;

export function get(tx?: Tx) {
  return db(tx).eklaimKonfigurasi.findUnique({ where: { id: ID } });
}

export function upsert(data: DataKonfigurasi) {
  return db().eklaimKonfigurasi.upsert({ where: { id: ID }, create: { id: ID, ...data }, update: data });
}

/**
 * Simpan dengan penjaga isian (compare-and-set): hanya berhasil bila URL, kunci, kode tarif, bulan wajib RME, dan
 * kebijakan HCU masih sama dengan `lama` yang dibaca pemanggil. Baris belum ada → buat (ON CONFLICT DO NOTHING, transaksi tidak
 * batal). false = didahului admin lain.
 */
export async function simpanTerjaga(lama: KonfigurasiRow | null, data: DataKonfigurasi, tx: Tx): Promise<boolean> {
  if (!lama) {
    const r = await db(tx).eklaimKonfigurasi.createMany({ data: [{ id: ID, ...data }], skipDuplicates: true });
    return r.count === 1;
  }
  const r = await db(tx).eklaimKonfigurasi.updateMany({
    where: {
      id: ID,
      baseUrl: lama.baseUrl,
      kunciEnc: lama.kunciEnc,
      kodeTarif: lama.kodeTarif,
      bulanWajibRme: lama.bulanWajibRme,
      hcuDihitungIcu: lama.hcuDihitungIcu,
    },
    data,
  });
  return r.count === 1;
}

export function listTarifPeta() {
  return db().tarifRsPeta.findMany({ select: { jenis: true, nilai: true, kunci: true } });
}
