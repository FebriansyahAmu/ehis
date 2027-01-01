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
const DENGAN_RINCIAN = { pengganti: { select: { id: true } }, pantau: true } satisfies Prisma.ObservationInclude;

const PENGUKURAN = {
  kunjunganId: true, beratBadan: true, tinggiBadan: true,
  tdSistolik: true, tdDiastolik: true, mapArteri: true, nadi: true, respirasi: true, suhu: true, spo2: true, gcsEye: true, gcsVerbal: true, gcsMotor: true,
  skalaNyeri: true, statusKesadaran: true, tidakDinilai: true, waktuObservasi: true,
} satisfies Prisma.ObservationSelect;

const KOLOM_NILAI = [
  "tdSistolik", "mapArteri", "nadi", "respirasi", "suhu", "spo2", "gcsEye", "gcsVerbal", "gcsMotor", "skalaNyeri", "statusKesadaran",
] as const satisfies readonly (keyof Prisma.ObservationWhereInput)[];

type UkuranDicari = ParameterVital | "mapArteri" | "beratBadan" | "tinggiBadan";
const SEMUA_UKURAN: readonly UkuranDicari[] = [...PARAMETER_VITAL, "mapArteri", "beratBadan", "tinggiBadan"];

const berlaku = (kunjunganIds: readonly string[]): Prisma.ObservationWhereInput => ({ kunjunganId: { in: [...kunjunganIds] }, ditarikAt: null });
const terukur = (kunjunganIds: readonly string[]): Prisma.ObservationWhereInput => ({
  ...berlaku(kunjunganIds),
  OR: KOLOM_NILAI.map((kolom) => ({ [kolom]: { not: null } })),
});

export type ObservationEntity = Awaited<ReturnType<typeof create>>;

export function create(data: CreateObservationData, tx?: Tx) {
  return db(tx).observation.create({ data, include: DENGAN_RINCIAN });
}

export function findKiriman(id: string, kunjunganId: string, tx?: Tx) {
  return db(tx).observation.findFirst({ where: { id, kunjunganId }, include: DENGAN_RINCIAN });
}

export async function tarik(id: string, kunjunganId: string, data: TarikData, tx?: Tx): Promise<boolean> {
  const { count } = await db(tx).observation.updateMany({ where: { id, kunjunganId, ditarikAt: null }, data });
  return count === 1;
}

export function halaman(kunjunganId: string, { limit, cursor }: { limit: number; cursor?: string }, tx?: Tx) {
  return db(tx).observation.findMany({
    where: { kunjunganId },
    include: DENGAN_RINCIAN,
    orderBy: TERBARU_DULU,
    take: limit,
    ...(cursor && { cursor: { id: cursor, kunjunganId }, skip: 1 }),
  });
}

export function rentang(kunjunganIds: readonly string[], mulai: Date, akhir: Date, tx?: Tx) {
  return db(tx).observation.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, waktuObservasi: { gte: mulai, lt: akhir } },
    include: DENGAN_RINCIAN,
    orderBy: TERLAMA_DULU,
  });
}

export function pantauTerakhir(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).observation.findFirst({
    where: { ...berlaku(kunjunganIds), pantau: { isNot: null } },
    include: DENGAN_RINCIAN,
    orderBy: TERBARU_DULU,
  });
}

export function penilaianSejak(kunjunganIds: readonly string[], sejak: Date, tx?: Tx) {
  return db(tx).observation.findMany({
    where: { ...berlaku(kunjunganIds), waktuObservasi: { gte: sejak } },
    select: { waktuObservasi: true, skalaNyeri: true, tidakDinilai: true, pantau: true },
  });
}

export async function fio2Sejak(kunjunganIds: readonly string[], sejak: Date, tx?: Tx) {
  const baris = await db(tx).observation.findMany({
    where: { ...berlaku(kunjunganIds), waktuObservasi: { gte: sejak }, pantau: { is: { fio2: { not: null } } } },
    orderBy: TERBARU_DULU,
    select: { waktuObservasi: true, pantau: { select: { fio2: true, fio2Perkiraan: true } } },
  });
  return baris.flatMap(({ waktuObservasi: waktu, pantau }) => (pantau?.fio2 ? [{ waktu, fio2: pantau.fio2, perkiraan: pantau.fio2Perkiraan }] : []));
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
            WHEN 'mapArteri' THEN o.map_arteri IS NOT NULL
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
  db(tx).observation.findFirst({ where: terukur([kunjunganId]), include: DENGAN_RINCIAN, orderBy });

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

const SUHU_DAN_BERAT = { suhu: true, beratBadan: true, waktuObservasi: true } satisfies Prisma.ObservationSelect;

export function suhuDanBerat(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).observation.findMany({
    where: { ...berlaku(kunjunganIds), OR: [{ suhu: { not: null } }, { beratBadan: { not: null } }] },
    orderBy: TERBARU_DULU,
    select: SUHU_DAN_BERAT,
  });
}

export async function suhuDanBeratPada(kunjunganIds: readonly string[], sebelum: Date, tx?: Tx) {
  const cari = (where: Prisma.ObservationWhereInput, orderBy: Prisma.ObservationOrderByWithRelationInput[]) =>
    db(tx).observation.findFirst({ where: { ...berlaku(kunjunganIds), ...where }, orderBy, select: SUHU_DAN_BERAT });
  const baris = await Promise.all([
    cari({ beratBadan: { gt: 0 }, waktuObservasi: { gte: sebelum } }, TERLAMA_DULU),
    cari({ beratBadan: { gt: 0 }, waktuObservasi: { lt: sebelum } }, TERBARU_DULU),
    cari({ suhu: { not: null }, waktuObservasi: { lt: sebelum } }, TERBARU_DULU),
  ]);
  return baris.flatMap((b) => b ?? []).sort((a, b) => b.waktuObservasi.getTime() - a.waktuObservasi.getTime());
}

export function ventilatorTerakhir(kunjunganIds: readonly string[], sejak: Date, tx?: Tx) {
  return db(tx).observation.findFirst({
    where: { ...berlaku(kunjunganIds), waktuObservasi: { gte: sejak }, pantau: { is: { ventMode: { not: null } } } },
    orderBy: TERBARU_DULU,
    select: { waktuObservasi: true, pantau: true },
  });
}
