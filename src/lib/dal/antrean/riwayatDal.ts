import type { Prisma } from "@/generated/prisma/client";
import { AKSI_PANGGIL } from "@/lib/antrean/aturan/alur";
import { db, type Tx } from "@/lib/db/prisma";

export interface CatatRiwayat {
  antreanId?: string;
  loketId?: string;
  aksi: string;
  keterangan?: string;
  data?: Prisma.InputJsonValue;
  oleh: string;
  olehUserId: string | null;
  waktu: Date;
}

export async function create(data: CatatRiwayat, tx?: Tx): Promise<void> {
  await db(tx).antreanRiwayat.create({ data });
}

export function listByAntrean(antreanId: string) {
  return db().antreanRiwayat.findMany({ where: { antreanId }, orderBy: { waktu: "asc" } });
}

export function listDiLoket(
  saring: { loketId: string; aksi: readonly string[]; sejak: Date; sampai: Date | null; limit: number },
) {
  return db().antreanRiwayat.findMany({
    where: {
      loketId: saring.loketId,
      aksi: { in: [...saring.aksi] },
      waktu: { gte: saring.sejak, ...(saring.sampai ? { lte: saring.sampai } : {}) },
    },
    orderBy: { waktu: "desc" },
    take: saring.limit,
    select: {
      id: true,
      aksi: true,
      keterangan: true,
      oleh: true,
      waktu: true,
      antrean: { select: { awalan: true, angka: true, poliAwalan: true, poliAngka: true, farmasiAngka: true } },
    },
  });
}

const ANTREAN_DIPANGGIL = {
  id: true,
  status: true,
  awalan: true,
  angka: true,
  poliAwalan: true,
  poliAngka: true,
  farmasiAngka: true,
  poli: { select: { location: { select: { nama: true } } } },
} satisfies Prisma.AntreanSelect;

const PANGGILAN = {
  id: true,
  aksi: true,
  waktu: true,
  loket: { select: { nama: true } },
  antrean: { select: ANTREAN_DIPANGGIL },
} satisfies Prisma.AntreanRiwayatSelect;

const PANGGILAN_POLI = {
  ...PANGGILAN,
  antrean: {
    select: {
      ...ANTREAN_DIPANGGIL,
      poliId: true,
      pasien: { select: { nama: true } },
      dokter: { select: { pegawai: { select: { gelarDepan: true, namaLengkap: true, gelarBelakang: true } } } },
    },
  },
} satisfies Prisma.AntreanRiwayatSelect;

const PANGGILAN_FARMASI = {
  ...PANGGILAN,
  loket: { select: { nama: true, posId: true } },
  antrean: { select: { ...ANTREAN_DIPANGGIL, pasien: { select: { nama: true } } } },
} satisfies Prisma.AntreanRiwayatSelect;

export type PanggilanFarmasiEntity = Prisma.AntreanRiwayatGetPayload<{ select: typeof PANGGILAN_FARMASI }>;
export type PanggilanEntity = Prisma.AntreanRiwayatGetPayload<{ select: typeof PANGGILAN }>;
export type PanggilanPoliEntity = Prisma.AntreanRiwayatGetPayload<{ select: typeof PANGGILAN_POLI }> & {
  panggilanKe: number;
};

const panggilanSejak = (aksi: string, sejak: Date, limit: number) =>
  ({
    where: { aksi, waktu: { gte: sejak }, antreanId: { not: null } },
    orderBy: [{ waktu: "desc" }, { id: "desc" }],
    take: limit,
  }) satisfies Prisma.AntreanRiwayatFindManyArgs;

export function listPanggilan(aksi: string, sejak: Date, limit: number): Promise<PanggilanEntity[]> {
  return db().antreanRiwayat.findMany({ ...panggilanSejak(aksi, sejak, limit), select: PANGGILAN });
}

export function listPanggilanFarmasi(sejak: Date, limit: number): Promise<PanggilanFarmasiEntity[]> {
  return db().antreanRiwayat.findMany({
    ...panggilanSejak(AKSI_PANGGIL.Farmasi, sejak, limit),
    select: PANGGILAN_FARMASI,
  });
}

export function findPanggilan(id: string, aksi: readonly string[], sejak: Date): Promise<PanggilanEntity | null> {
  return db().antreanRiwayat.findFirst({
    where: { id, aksi: { in: [...aksi] }, waktu: { gte: sejak }, antreanId: { not: null } },
    select: PANGGILAN,
  });
}

export async function listPanggilanPoli(sejak: Date, perPoli: number): Promise<PanggilanPoliEntity[]> {
  const terakhir = await db().$queryRaw<{ id: string; panggilanKe: number }[]>`
    SELECT id, "panggilanKe"
    FROM (
      SELECT p.id, p."panggilanKe", row_number() OVER (PARTITION BY p.poli_id ORDER BY p.waktu DESC, p.id DESC) AS urut_poli
      FROM (
        SELECT r.id, r.waktu, a.poli_id,
          (count(*) OVER (PARTITION BY r.antrean_id))::int AS "panggilanKe",
          row_number() OVER (PARTITION BY r.antrean_id ORDER BY r.waktu DESC, r.id DESC) AS urut_antrean
        FROM antrean.riwayat r
        JOIN antrean.antrean a ON a.id = r.antrean_id
        WHERE r.aksi = ${AKSI_PANGGIL.Poli} AND r.waktu >= ${sejak} AND a.poli_id IS NOT NULL
      ) p
      WHERE p.urut_antrean = 1
    ) t
    WHERE t.urut_poli <= ${perPoli}
  `;
  const jumlah = new Map(terakhir.map((t) => [t.id, t.panggilanKe]));
  const baris = await db().antreanRiwayat.findMany({
    where: { id: { in: [...jumlah.keys()] } },
    orderBy: [{ waktu: "desc" }, { id: "desc" }],
    select: PANGGILAN_POLI,
  });
  return baris.map((b) => ({ ...b, panggilanKe: jumlah.get(b.id) ?? 1 }));
}
