import { db, type Tx } from "@/lib/db/prisma";
import { TASK_GUGUR, type KirimTask, type TaskId } from "@/lib/schemas/antrean/nilai";

export interface BuatTask {
  antreanId: string;
  taskid: TaskId;
  waktu: Date;
  kirim: KirimTask;
  jadwalAt: Date;
}

export interface HasilKirimTask {
  kirim: KirimTask;
  percobaan?: number;
  jadwalAt?: Date;
  terkirimAt?: Date;
  mode?: string;
  galat?: string | null;
}

const antreKirim = (kini: Date) => ({ kirim: "menunggu", antreAt: kini, jadwalAt: kini });
const ulangDariAwal = (kini: Date) => ({ ...antreKirim(kini), percobaan: 0, galat: null });

export async function create(data: BuatTask[], tx: Tx): Promise<void> {
  await tx.antreanTask.createMany({ data: data.map((t) => ({ ...t, antreAt: t.jadwalAt })) });
}

export async function lepasTertahan(antreanId: string, kini: Date, tx: Tx): Promise<void> {
  await tx.antreanTask.updateMany({
    where: { antreanId, kirim: "tertahan" },
    data: antreKirim(kini),
  });
}

export async function lepasTertahanPoli(poliId: string, kini: Date, tx: Tx): Promise<void> {
  await tx.antreanTask.updateMany({
    where: { kirim: "tertahan", antrean: { poliId, dokterId: { not: null } } },
    data: antreKirim(kini),
  });
}

export async function lewati(antreanId: string, tx: Tx): Promise<void> {
  await tx.antreanTask.updateMany({
    where: { antreanId, kirim: { in: ["menunggu", "tertahan", "gagal"] } },
    data: { kirim: "dilewati" },
  });
}

export function findById(id: string) {
  return db().antreanTask.findUnique({
    where: { id },
    include: { antrean: { select: { tanggal: true, jenisPasien: true, tasks: true } } },
  });
}

export async function koreksiWaktu(id: string, lama: Date, waktu: Date, kini: Date, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanTask.updateMany({
    where: { id, waktu: lama, kirim: { not: "diproses" } },
    data: { waktu },
  });
  if (count === 0) return false;
  await tx.antreanTask.updateMany({
    where: { id, kirim: { in: ["terkirim", "gagal"] } },
    data: ulangDariAwal(kini),
  });
  return true;
}

export interface TaskJatuhTempo {
  id: string;
  antreanId: string;
}

export function listJatuhTempo(kini: Date, limit: number): Promise<TaskJatuhTempo[]> {
  return db().$queryRaw<TaskJatuhTempo[]>`
    SELECT kepala.id, kepala.antrean_id AS "antreanId"
    FROM (
      SELECT DISTINCT ON (t.antrean_id) t.id, t.antrean_id, t.kirim, t.jadwal_at
      FROM antrean.task t
      WHERE t.kirim NOT IN ('terkirim', 'dilewati')
        AND NOT (
          t.kirim = 'gagal'
          AND EXISTS (SELECT 1 FROM antrean.task g WHERE g.antrean_id = t.antrean_id AND g.taskid = ${TASK_GUGUR})
        )
      ORDER BY t.antrean_id, t.taskid
    ) kepala
    WHERE kepala.kirim = 'menunggu' AND kepala.jadwal_at <= ${kini}
    ORDER BY kepala.jadwal_at
    LIMIT ${limit}
  `;
}

export async function ambil(id: string, kini: Date): Promise<boolean> {
  const { count } = await db().antreanTask.updateMany({
    where: { id, kirim: "menunggu", jadwalAt: { lte: kini } },
    data: { kirim: "diproses", mulaiAt: kini },
  });
  return count === 1;
}

export async function simpanHasil(id: string, hasil: HasilKirimTask): Promise<void> {
  await db().antreanTask.updateMany({ where: { id, kirim: "diproses" }, data: hasil });
}

export async function pulihkanMacet(sebelum: Date, kini: Date): Promise<void> {
  await db().antreanTask.updateMany({
    where: { kirim: "diproses", mulaiAt: { lt: sebelum } },
    data: { kirim: "menunggu", jadwalAt: kini },
  });
}

export async function jadwalkanUlang(
  { tanggal, taskIds }: { tanggal?: Date; taskIds?: string[] },
  kini: Date,
): Promise<number> {
  const { count } = await db().antreanTask.updateMany({
    where: {
      OR: [{ kirim: "gagal" }, { kirim: "terkirim", galat: { not: null } }],
      ...(tanggal ? { antrean: { tanggal } } : {}),
      ...(taskIds ? { id: { in: taskIds } } : {}),
    },
    data: ulangDariAwal(kini),
  });
  return count;
}
