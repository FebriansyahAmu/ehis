import { Prisma } from "@/generated/prisma/client";
import { polaMengandung } from "@/lib/db/polaCari";
import { db } from "@/lib/db/prisma";
import type { SyaratCari } from "@/lib/master/wilayah/cari";

export interface WilayahListFilter {
  level?: number;
  parentKode?: string;
  limit: number;
}

export function list({ level, parentKode, limit }: WilayahListFilter) {
  return db().wilayah.findMany({ where: { level, parentKode }, orderBy: { kode: "asc" }, take: limit });
}

export function findByKodes(kodes: string[]) {
  return db().wilayah.findMany({ where: { kode: { in: kodes } }, orderBy: { kode: "asc" } });
}

export async function hitungAnak(induk: string[]): Promise<Map<string, number>> {
  const baris = await db().wilayah.groupBy({ by: ["parentKode"], where: { parentKode: { in: induk } }, _count: { _all: true } });
  return new Map(baris.map(({ parentKode, _count }) => [parentKode ?? "", _count._all]));
}

export async function hitungTurunan(induk: string | undefined): Promise<{ level: number; jumlah: number }[]> {
  const baris = await db().wilayah.groupBy({
    by: ["level"],
    where: induk ? { kode: { startsWith: `${induk}.` } } : undefined,
    _count: { _all: true },
    orderBy: { level: "asc" },
  });
  return baris.map(({ level, _count }) => ({ level, jumlah: _count._all }));
}

export interface SaringanCari {
  syarat: SyaratCari;
  di?: string;
  tingkat?: number;
  batas: number;
}

export interface BarisCari {
  kode: string;
  nama: string;
  level: number;
  parentKode: string | null;
  kodeFlat: string;
  jumlah: number;
}

const NAMA = Prisma.sql`lower(nama)`;
const NAMA_INTI = Prisma.sql`regexp_replace(${NAMA}, '^(kabupaten|kota)( administrasi)? ', '')`;

function pencocokan(syarat: SyaratCari): { cocok: Prisma.Sql; peringkat: Prisma.Sql } {
  if (syarat.jenis === "kode") return { cocok: Prisma.sql`starts_with(kode_flat, ${syarat.digit})`, peringkat: Prisma.sql`0` };
  const { kata } = syarat;
  return {
    cocok: Prisma.sql`nama ILIKE ${polaMengandung(kata)}`,
    peringkat: Prisma.sql`CASE
      WHEN ${NAMA} = ${kata} OR ${NAMA_INTI} = ${kata} THEN 0
      WHEN starts_with(${NAMA}, ${kata}) OR starts_with(${NAMA_INTI}, ${kata}) THEN 1
      WHEN position(${` ${kata}`} IN ${NAMA}) > 0 THEN 2
      ELSE 3
    END`,
  };
}

export function cari({ syarat, di, tingkat, batas }: SaringanCari): Promise<BarisCari[]> {
  const { cocok, peringkat } = pencocokan(syarat);
  const lingkup = di ? Prisma.sql`AND starts_with(kode, ${`${di}.`})` : Prisma.empty;
  const batasTingkat = tingkat ? Prisma.sql`CASE WHEN level = ${tingkat} THEN ${batas} ELSE 1 END` : Prisma.sql`${batas}`;
  return db().$queryRaw<BarisCari[]>`
    WITH cocok AS (
      SELECT kode, nama, level, parent_kode, kode_flat, ${peringkat} AS peringkat
      FROM master.wilayah
      WHERE ${cocok} ${lingkup}
    ), urut AS (
      SELECT *,
        row_number() OVER (PARTITION BY level ORDER BY peringkat, kode) AS urutan,
        count(*) OVER (PARTITION BY level)::int AS jumlah
      FROM cocok
    )
    SELECT kode, nama, level, parent_kode AS "parentKode", kode_flat AS "kodeFlat", jumlah
    FROM urut
    WHERE urutan <= ${batasTingkat}
    ORDER BY level, urutan`;
}
