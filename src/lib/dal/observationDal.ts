import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import { PARAMETER_VITAL, type ParameterVital } from "@/lib/vital/parameter";

export type CreateObservationData = Prisma.ObservationUncheckedCreateInput;

export interface TarikData {
  ditarikAt: Date;
  ditarikOleh: string;
  ditarikUserId: string | null;
  alasanTarik: string;
}

const TERBARU_DULU = [{ waktuObservasi: "desc" }, { createdAt: "desc" }, { id: "desc" }] satisfies Prisma.ObservationOrderByWithRelationInput[];
const TERLAMA_DULU = [{ waktuObservasi: "asc" }, { createdAt: "asc" }, { id: "asc" }] satisfies Prisma.ObservationOrderByWithRelationInput[];
const DENGAN_PENGGANTI = { pengganti: { select: { id: true } } } satisfies Prisma.ObservationInclude;

const PENGUKURAN = {
  kunjunganId: true, beratBadan: true, tinggiBadan: true,
  tdSistolik: true, tdDiastolik: true, nadi: true, respirasi: true, suhu: true, spo2: true, gcsEye: true, gcsVerbal: true, gcsMotor: true,
  skalaNyeri: true, statusKesadaran: true, tidakDinilai: true, waktuObservasi: true,
} satisfies Prisma.ObservationSelect;

const KOLOM_NILAI = [
  "tdSistolik", "nadi", "respirasi", "suhu", "spo2", "gcsEye", "gcsVerbal", "gcsMotor", "skalaNyeri", "statusKesadaran",
] as const satisfies readonly (keyof Prisma.ObservationWhereInput)[];

type UkuranDicari = ParameterVital | "beratBadan" | "tinggiBadan";
const SEMUA_UKURAN: readonly UkuranDicari[] = [...PARAMETER_VITAL, "beratBadan", "tinggiBadan"];

const berlaku = (kunjunganIds: readonly string[]): Prisma.ObservationWhereInput => ({ kunjunganId: { in: [...kunjunganIds] }, ditarikAt: null });
const terukur = (kunjunganIds: readonly string[]): Prisma.ObservationWhereInput => ({
  ...berlaku(kunjunganIds),
  OR: KOLOM_NILAI.map((kolom) => ({ [kolom]: { not: null } })),
});

export type ObservationEntity = Awaited<ReturnType<typeof create>>;

export function create(data: CreateObservationData, tx?: Tx) {
  return db(tx).observation.create({ data, include: DENGAN_PENGGANTI });
}

export function findKiriman(id: string, kunjunganId: string, tx?: Tx) {
  return db(tx).observation.findFirst({ where: { id, kunjunganId }, include: DENGAN_PENGGANTI });
}

export async function tarik(id: string, kunjunganId: string, data: TarikData, tx?: Tx): Promise<boolean> {
  const { count } = await db(tx).observation.updateMany({ where: { id, kunjunganId, ditarikAt: null }, data });
  return count === 1;
}

export function halaman(kunjunganId: string, { limit, cursor }: { limit: number; cursor?: string }, tx?: Tx) {
  return db(tx).observation.findMany({
    where: { kunjunganId },
    include: DENGAN_PENGGANTI,
    orderBy: TERBARU_DULU,
    take: limit,
    ...(cursor && { cursor: { id: cursor, kunjunganId }, skip: 1 }),
  });
}

export async function pengukuranTerbaru(kunjunganIds: readonly string[], ukuran: readonly UkuranDicari[] = SEMUA_UKURAN, tx?: Tx) {
  const terbaru = await db(tx).$queryRaw<{ id: string }[]>`
    SELECT DISTINCT b.id::text AS id
      FROM unnest(${[...kunjunganIds]}::uuid[]) AS k(id)
     CROSS JOIN unnest(${[...ukuran]}::text[]) AS u(nama)
     CROSS JOIN LATERAL (
       SELECT o.id
         FROM medicalrecord.observation o
        WHERE o.kunjungan_id = k.id
          AND o.ditarik_at IS NULL
          AND (o.tidak_dinilai ->> u.nama <> 'Tidak_Diukur' OR CASE u.nama
            WHEN 'td' THEN o.td_sistolik IS NOT NULL
            WHEN 'nadi' THEN o.nadi IS NOT NULL
            WHEN 'respirasi' THEN o.respirasi IS NOT NULL
            WHEN 'suhu' THEN o.suhu IS NOT NULL
            WHEN 'spo2' THEN o.spo2 IS NOT NULL
            WHEN 'gcsEye' THEN o.gcs_eye IS NOT NULL
            WHEN 'gcsVerbal' THEN o.gcs_verbal IS NOT NULL
            WHEN 'gcsMotor' THEN o.gcs_motor IS NOT NULL
            WHEN 'skalaNyeri' THEN o.skala_nyeri IS NOT NULL
            WHEN 'kesadaran' THEN o.status_kesadaran IS NOT NULL
            WHEN 'beratBadan' THEN o.berat_badan > 0
            WHEN 'tinggiBadan' THEN o.tinggi_badan > 0
          END)
        ORDER BY o.waktu_observasi DESC, o.created_at DESC, o.id DESC
        LIMIT 1
     ) b`;
  return db(tx).observation.findMany({ where: { ...berlaku(kunjunganIds), id: { in: terbaru.map(({ id }) => id) } }, orderBy: TERBARU_DULU, select: PENGUKURAN });
}

export async function terakhirDiukur(kunjunganIds: readonly string[], tx?: Tx): Promise<{ kunjunganId: string; waktu: Date }[]> {
  const baris = await db(tx).observation.groupBy({ by: ["kunjunganId"], where: terukur(kunjunganIds), _max: { waktuObservasi: true } });
  return baris.flatMap(({ kunjunganId, _max: { waktuObservasi: waktu } }) => (waktu ? [{ kunjunganId, waktu }] : []));
}

const ujung = (kunjunganId: string, orderBy: Prisma.ObservationOrderByWithRelationInput[], tx?: Tx) =>
  db(tx).observation.findFirst({ where: terukur([kunjunganId]), include: DENGAN_PENGGANTI, orderBy });

export const pertama = (kunjunganId: string, tx?: Tx) => ujung(kunjunganId, TERLAMA_DULU, tx);
export const terakhir = (kunjunganId: string, tx?: Tx) => ujung(kunjunganId, TERBARU_DULU, tx);

export const jumlah = (kunjunganId: string, tx?: Tx) => db(tx).observation.count({ where: terukur([kunjunganId]) });

export function beratTerakhir(kunjunganId: string, tx?: Tx) {
  return db(tx).observation.findFirst({
    where: { ...berlaku([kunjunganId]), beratBadan: { gt: 0 } },
    orderBy: TERBARU_DULU,
    select: { beratBadan: true, waktuObservasi: true },
  });
}

export function tinggiTerakhir(kunjunganId: string, tx?: Tx) {
  return db(tx).observation.findFirst({
    where: { ...berlaku([kunjunganId]), tinggiBadan: { gt: 0 } },
    orderBy: TERBARU_DULU,
    select: { tinggiBadan: true, waktuObservasi: true },
  });
}

export function suhuDanBerat(kunjunganId: string, tx?: Tx) {
  return db(tx).observation.findMany({
    where: { ...berlaku([kunjunganId]), OR: [{ suhu: { not: null } }, { beratBadan: { not: null } }] },
    orderBy: TERBARU_DULU,
    select: { suhu: true, beratBadan: true, waktuObservasi: true },
  });
}
