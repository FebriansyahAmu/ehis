import { Prisma } from "@/generated/prisma/client";
import type { PenjaminTagihan, SaringanTagihan, StatusTagihan } from "@/lib/billing/saringanTagihan";
import { SUDAH_HADIR_SQL } from "@/lib/dal/kunjungan/saringBooking";
import { polaMengandung } from "@/lib/db/polaCari";
import { db } from "@/lib/db/prisma";

export interface SaringanKunjungan extends Omit<SaringanTagihan, "dari" | "sampai"> {
  dari?: Date;
  sampai?: Date;
}

const DIBAYAR = Prisma.sql`COALESCE((SELECT SUM(b.nominal) FROM billing.payment b WHERE b.invoice_id = i.id AND NOT b.voided), 0)`;
const BELUM_TERTUTUP = Prisma.sql`(i.status IS DISTINCT FROM 'Final' OR ${DIBAYAR} < i.total_final - i.total_koreksi)`;

const MUNGKIN: Record<StatusTagihan, Prisma.Sql> = {
  "belum-lunas": BELUM_TERTUTUP,
  "dibayar-sebagian": Prisma.sql`${BELUM_TERTUTUP} AND ${DIBAYAR} > 0`,
  lunas: Prisma.sql`i.id IS NOT NULL`,
  "tanpa-biaya": Prisma.sql`(i.status IS DISTINCT FROM 'Final' OR i.total_final = 0)`,
  "perlu-dikembalikan": Prisma.sql`i.status = 'Final' AND ${DIBAYAR} > i.total_final - i.total_koreksi`,
  "menunggu-deposit": Prisma.sql`k.unit = 'RawatInap' AND k.status IN ('Registered', 'Queued', 'InService') AND ${DIBAYAR} <= 0`,
};

const PENJAMIN: Record<PenjaminTagihan, Prisma.Sql> = {
  umum: Prisma.sql`k.penjamin_tipe = 'Umum'`,
  penjamin: Prisma.sql`k.penjamin_tipe <> 'Umum'`,
  bpjs: Prisma.sql`k.penjamin_tipe IN ('BPJS_PBI', 'BPJS_Non_PBI')`,
  asuransi: Prisma.sql`k.penjamin_tipe = 'Asuransi'`,
  jamkesda: Prisma.sql`k.penjamin_tipe = 'Jamkesda'`,
};

function mengandung(kata: string): Prisma.Sql {
  const pola = polaMengandung(kata);
  return Prisma.sql`k.id IN (
    SELECT x.id FROM encounter.kunjungan x JOIN pendaftaran.pasien p ON p.id = x.patient_id
      WHERE p.nama ILIKE ${pola} OR p.no_rm ILIKE ${pola}
    UNION SELECT x.id FROM encounter.kunjungan x WHERE x.no_kunjungan ILIKE ${pola}
    UNION SELECT x.kunjungan_id FROM billing.invoice x WHERE x.no_invoice ILIKE ${pola}
  )`;
}

function syarat({ q, kunjunganId, status, unit, penjamin, kelas, dari, sampai }: SaringanKunjungan, sesudah: string | undefined) {
  return [
    Prisma.sql`k.deleted_at IS NULL AND k.status <> 'Cancelled' AND ${SUDAH_HADIR_SQL}`,
    kunjunganId && Prisma.sql`k.id = ${kunjunganId}::uuid`,
    q && mengandung(q),
    status && MUNGKIN[status],
    unit && Prisma.sql`k.unit = ${unit}::encounter."KunjunganUnit"`,
    penjamin && PENJAMIN[penjamin],
    kelas && Prisma.sql`k.kelas = ${kelas}::encounter."KelasRawat"`,
    dari && Prisma.sql`k.waktu_kunjungan >= ${dari}`,
    sampai && Prisma.sql`k.waktu_kunjungan <= ${sampai}`,
    sesudah &&
      Prisma.sql`(k.waktu_kunjungan, k.id) < (SELECT s.waktu_kunjungan, s.id FROM encounter.kunjungan s WHERE s.id = ${sesudah}::uuid)`,
  ].filter((s): s is Prisma.Sql => !!s);
}

export async function cariIdKunjungan(saringan: SaringanKunjungan, batas: number, sesudah?: string): Promise<string[]> {
  const baris = await db().$queryRaw<{ id: string }[]>`
    SELECT k.id::text AS id
      FROM encounter.kunjungan k
      LEFT JOIN billing.invoice i ON i.kunjungan_id = k.id
     WHERE ${Prisma.join(syarat(saringan, sesudah), " AND ")}
     ORDER BY k.waktu_kunjungan DESC, k.id DESC
     LIMIT ${batas}`;
  return baris.map(({ id }) => id);
}
