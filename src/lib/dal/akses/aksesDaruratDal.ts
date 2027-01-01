import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

const DIRAWAT = {
  deletedAt: null,
  OR: [{ status: "InService" }, { bedAllocations: { some: { status: "Occupied" } } }],
} satisfies Prisma.KunjunganWhereInput;

export function cariDirawat(noRm: string) {
  return db().kunjungan.findMany({
    where: { ...DIRAWAT, pasien: { noRm, deletedAt: null } },
    select: {
      id: true, patientId: true, dpjpId: true, status: true, unit: true, areaRawat: true, ruanganId: true,
      pasien: { select: { nama: true, noRm: true } },
    },
    orderBy: { waktuKunjungan: "desc" },
    take: 5,
  });
}

export async function namaRuangan(ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
  if (ids.length === 0) return new Map();
  const ruangan = await db().location.findMany({ where: { id: { in: [...ids] } }, select: { id: true, nama: true } });
  return new Map(ruangan.map(({ id, nama }) => [id, nama]));
}

export const buat = (data: Prisma.AksesDaruratUncheckedCreateInput) => db().aksesDarurat.create({ data });

export interface BarisDarurat {
  id: string;
  pegawai_nama: string;
  patient_id: string;
  pasien_nama: string | null;
  no_rm: string | null;
  area: string;
  sebab: string;
  keterangan: string | null;
  mulai_at: Date;
  berakhir_at: Date;
  bagian: string[];
}

export function daftar(sejak: Date, limit = 200) {
  return db().$queryRaw<BarisDarurat[]>`
    SELECT d."id", d."pegawai_nama", d."patient_id", p."nama" AS "pasien_nama", p."no_rm", d."area", d."sebab", d."keterangan", d."mulai_at", d."berakhir_at",
           ARRAY(
             SELECT DISTINCT b FROM "auth"."akses_rekam_medis" a CROSS JOIN LATERAL unnest(a."domains") AS b
              WHERE a."user_id" = d."user_id" AND a."patient_id" = d."patient_id" AND a."outcome" = 'darurat'
                AND a."last_at" >= d."mulai_at" AND a."first_at" < d."berakhir_at"
              ORDER BY b
           ) AS "bagian"
      FROM "auth"."akses_darurat" d
      LEFT JOIN "pendaftaran"."pasien" p ON p."id" = d."patient_id"
     WHERE d."mulai_at" >= ${sejak}
     ORDER BY d."mulai_at" DESC, d."id" DESC
     LIMIT ${limit}
  `;
}
