import { db, type Tx } from "@/lib/db/prisma";
import { Prisma } from "@/generated/prisma/client";
import { jumlahkanCatatan, KATEGORI_CATATAN, type JumlahCatatan, type KategoriCatatan } from "@/lib/kunjungan/catatanKlinis";
import { TABEL_CATATAN, type TabelCatatan } from "./tabelCatatan";

interface Baris {
  kategori: KategoriCatatan;
  jumlah: number;
}

const BELUM_DIHAPUS = Prisma.sql`AND deleted_at IS NULL`;
const BELUM_DIBATALKAN = Prisma.sql`AND status <> 'Dibatalkan'`;

const hitungTabel = (kategori: KategoriCatatan, tabel: TabelCatatan, kunjunganId: string): Prisma.Sql => Prisma.sql`
  SELECT ${kategori}::text AS kategori, count(*)::int AS jumlah
  FROM ${Prisma.raw(`medicalrecord.${tabel.nama}`)}
  WHERE kunjungan_id = ${kunjunganId}::uuid
    ${tabel.bisaDihapus ? BELUM_DIHAPUS : Prisma.empty}
    ${tabel.bisaDibatalkan ? BELUM_DIBATALKAN : Prisma.empty}
    ${tabel.hanyaBila ? Prisma.raw(`AND ${tabel.hanyaBila}`) : Prisma.empty}`;

export async function hitungCatatan(kunjunganId: string, tx?: Tx): Promise<JumlahCatatan> {
  const perTabel = KATEGORI_CATATAN.flatMap((kategori) =>
    TABEL_CATATAN[kategori].map((tabel) => hitungTabel(kategori, tabel, kunjunganId)),
  );
  const baris = await db(tx).$queryRaw<Baris[]>`${Prisma.join(perTabel, " UNION ALL ")}`;
  return jumlahkanCatatan(baris);
}
