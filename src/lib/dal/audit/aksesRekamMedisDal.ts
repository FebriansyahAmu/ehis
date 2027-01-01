// DAL log akses BACA rekam medis — auth.akses_rekam_medis (append-only, lihat migrasi
// 20261121120000). SQL mentah ber-template (nilai selalu jadi parameter $n — aturan S4):
// upsert butuh ON CONFLICT + union array yang tak bisa diekspresikan Prisma upsert.

import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

export interface AksesUpsert {
  id: string;
  userId: string;
  pegawaiId: string | null;
  roles: string[];
  patientId: string | null;
  kunjunganId: string | null;
  subjectKey: string;
  unit: string | null;
  jalur: string;
  domains: string[];
  outcome: string;
  ipHash: string | null;
  bucketStart: Date;
  at: Date;
}

export interface AksesDaftarUpsert extends Pick<AksesUpsert, "userId" | "pegawaiId" | "roles" | "domains" | "ipHash" | "bucketStart" | "at"> {
  careUnits: string[];
  jalurLuarUnit: string;
}

const SUDAH_TERCATAT = Prisma.sql`
    ON CONFLICT ("user_id","subject_key","bucket_start","outcome") DO UPDATE SET
      "last_at" = GREATEST("akses_rekam_medis"."last_at", EXCLUDED."last_at"),
      "hit_count" = "akses_rekam_medis"."hit_count" + 1,
      "domains" = ARRAY(
        SELECT DISTINCT d FROM unnest("akses_rekam_medis"."domains" || EXCLUDED."domains") AS d ORDER BY d
      )`;

/** Insert, atau perbarui baris di jendela yang sama (last_at maju · hit_count+1 · domains ∪). */
export function upsert(e: AksesUpsert) {
  return db().$executeRaw`
    INSERT INTO "auth"."akses_rekam_medis"
      ("id","user_id","pegawai_id","roles","patient_id","kunjungan_id","subject_key","unit","jalur",
       "domains","outcome","ip_hash","bucket_start","first_at","last_at")
    VALUES
      (${e.id}::uuid, ${e.userId}::uuid, ${e.pegawaiId}::uuid, ${e.roles}::text[], ${e.patientId}::uuid,
       ${e.kunjunganId}::uuid, ${e.subjectKey}, ${e.unit}, ${e.jalur}, ${e.domains}::text[], ${e.outcome},
       ${e.ipHash}, ${e.bucketStart}, ${e.at}, ${e.at})
    ${SUDAH_TERCATAT}
  `;
}

export function upsertKunjungan(kunjunganIds: readonly string[], e: AksesDaftarUpsert) {
  return db().$executeRaw`
    INSERT INTO "auth"."akses_rekam_medis"
      ("id","user_id","pegawai_id","roles","patient_id","kunjungan_id","subject_key","unit","jalur",
       "domains","outcome","ip_hash","bucket_start","first_at","last_at")
    SELECT gen_random_uuid(), ${e.userId}::uuid, ${e.pegawaiId}::uuid, ${e.roles}::text[], k."patient_id", k."id", k."id"::text, k."unit"::text,
      CASE WHEN k."unit"::text = ANY(${e.careUnits}::text[]) THEN 'unit' ELSE ${e.jalurLuarUnit} END,
      ${e.domains}::text[], 'allowed', ${e.ipHash}, ${e.bucketStart}, ${e.at}, ${e.at}
    FROM "encounter"."kunjungan" k WHERE k."id" = ANY(${[...kunjunganIds]}::uuid[])
    ${SUDAH_TERCATAT}
  `;
}

export interface SusulanRow {
  nama_lengkap: string | null;
  domains: string[];
  last_at: Date;
}

export function daftarSusulan(kunjunganId: string, limit = 5) {
  return db().$queryRaw<SusulanRow[]>`
    SELECT pg."nama_lengkap", a."domains", a."last_at"
      FROM "auth"."akses_rekam_medis" a
      LEFT JOIN "master"."pegawai" pg ON pg."id" = a."pegawai_id"
     WHERE a."kunjungan_id" = ${kunjunganId}::uuid AND a."outcome" = 'susulan'
     ORDER BY a."last_at" DESC
     LIMIT ${limit}
  `;
}

export interface LuarAreaRow {
  pegawai_id: string;
  nama_lengkap: string;
  nip: string | null;
  unit_kerja: string | null;
  area: string;
  kunjungan: number;
  kunjungan_ditulis: number;
  terakhir: Date;
}

export function rekapLuarArea(sejak: Date, awalanTulis: string, limit = 200) {
  return db().$queryRaw<LuarAreaRow[]>`
    SELECT a."pegawai_id", pg."nama_lengkap", pg."nip", pg."unit_kerja", a."unit" AS "area",
           COUNT(DISTINCT a."kunjungan_id")::int AS "kunjungan",
           COUNT(DISTINCT a."kunjungan_id") FILTER (
             WHERE EXISTS (SELECT 1 FROM unnest(a."domains") AS d WHERE starts_with(d, ${awalanTulis}))
           )::int AS "kunjungan_ditulis",
           MAX(a."last_at") AS "terakhir"
      FROM "auth"."akses_rekam_medis" a
      JOIN "master"."pegawai" pg ON pg."id" = a."pegawai_id"
     WHERE a."outcome" = 'luar_area' AND a."last_at" >= ${sejak}
     GROUP BY a."pegawai_id", pg."nama_lengkap", pg."nip", pg."unit_kerja", a."unit"
     ORDER BY "kunjungan_ditulis" DESC, "terakhir" DESC
     LIMIT ${limit}
  `;
}

/** Subjek ringan untuk log: pasien + unit dari kunjungan (dipakai bila rute hanya tahu kunjunganId). */
export async function findKunjunganSubject(kunjunganId: string) {
  const rows = await db().$queryRaw<{ patient_id: string; unit: string }[]>`
    SELECT "patient_id", "unit"::text AS "unit" FROM "encounter"."kunjungan" WHERE "id" = ${kunjunganId}::uuid LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function findPasienByNoRm(noRm: string) {
  const rows = await db().$queryRaw<{ id: string; no_rm: string; nama: string }[]>`
    SELECT "id", "no_rm", "nama" FROM "pendaftaran"."pasien" WHERE "no_rm" = ${noRm} LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function findPegawai(id: string) {
  const rows = await db().$queryRaw<{ id: string; nama_lengkap: string; nip: string | null }[]>`
    SELECT "id", "nama_lengkap", "nip" FROM "master"."pegawai" WHERE "id" = ${id}::uuid LIMIT 1
  `;
  return rows[0] ?? null;
}

export function searchPegawai(q: string, limit = 10) {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return db().$queryRaw<{ id: string; nama_lengkap: string; nip: string | null }[]>`
    SELECT "id", "nama_lengkap", "nip" FROM "master"."pegawai"
     WHERE "nama_lengkap" ILIKE ${like} OR "nip" ILIKE ${like}
     ORDER BY "nama_lengkap" LIMIT ${limit}
  `;
}

export interface AksesRow {
  id: string;
  first_at: Date;
  last_at: Date;
  hit_count: number;
  outcome: string;
  jalur: string;
  domains: string[];
  unit: string | null;
  roles: string[];
  pegawai_id: string | null;
  pegawai_nama: string | null;
  pegawai_nip: string | null;
  patient_id: string | null;
  no_rm: string | null;
  pasien_nama: string | null;
  kunjungan_id: string | null;
  no_kunjungan: string | null;
}

export interface AksesListFilter {
  patientId?: string;
  pegawaiId?: string;
  dari?: Date;
  sampai?: Date; // eksklusif
  cursor?: { lastAt: Date; id: string };
  limit: number;
}

/** Daftar terbaru dulu (last_at DESC, id DESC) + keyset pagination. Ambil limit+1 utk deteksi halaman berikut. */
export function list(f: AksesListFilter) {
  const where: Prisma.Sql[] = [];
  if (f.patientId) where.push(Prisma.sql`a."patient_id" = ${f.patientId}::uuid`);
  if (f.pegawaiId) where.push(Prisma.sql`a."pegawai_id" = ${f.pegawaiId}::uuid`);
  if (f.dari) where.push(Prisma.sql`a."last_at" >= ${f.dari}`);
  if (f.sampai) where.push(Prisma.sql`a."last_at" < ${f.sampai}`);
  if (f.cursor) where.push(Prisma.sql`(a."last_at", a."id") < (${f.cursor.lastAt}, ${f.cursor.id}::uuid)`);
  const whereSql = where.length ? Prisma.sql`WHERE ${Prisma.join(where, " AND ")}` : Prisma.empty;

  return db().$queryRaw<AksesRow[]>`
    SELECT a."id", a."first_at", a."last_at", a."hit_count", a."outcome", a."jalur", a."domains", a."unit", a."roles",
           a."pegawai_id", pg."nama_lengkap" AS "pegawai_nama", pg."nip" AS "pegawai_nip",
           a."patient_id", ps."no_rm", ps."nama" AS "pasien_nama",
           a."kunjungan_id", k."no_kunjungan"
      FROM "auth"."akses_rekam_medis" a
      LEFT JOIN "master"."pegawai" pg ON pg."id" = a."pegawai_id"
      LEFT JOIN "pendaftaran"."pasien" ps ON ps."id" = a."patient_id"
      LEFT JOIN "encounter"."kunjungan" k ON k."id" = a."kunjungan_id"
      ${whereSql}
     ORDER BY a."last_at" DESC, a."id" DESC
     LIMIT ${f.limit + 1}
  `;
}
