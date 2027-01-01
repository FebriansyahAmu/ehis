import { db, type Tx } from "@/lib/db/prisma";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";

export interface SubjekAkses {
  userId: string;
  pegawaiId: string;
  kunjunganId: string;
  patientId: string;
  dpjpId: string | null;
}

export interface BarisFakta {
  profesi: string | null;
  dpjp: boolean;
  rawat_bersama: boolean;
  memberi_instruksi: boolean;
  pindah: { dariKelas: string | null; keKelas: string | null; selesaiAt: string | null }[];
  area_lanjutan: AreaRawat | null;
  area_lain: AreaRawat[];
  darurat_sampai: Date | null;
  memegang_bed: boolean;
  mode: string | null;
}

export async function muatFakta({ userId, pegawaiId, kunjunganId, patientId, dpjpId }: SubjekAkses, tx?: Tx): Promise<BarisFakta> {
  const [baris] = await db(tx).$queryRaw<BarisFakta[]>`
    SELECT
      (SELECT p."profesi" FROM "master"."pegawai" p WHERE p."id" = ${pegawaiId}::uuid) AS "profesi",
      EXISTS (SELECT 1 FROM "master"."dokter" d WHERE d."id" = ${dpjpId}::uuid AND d."pegawai_id" = ${pegawaiId}::uuid) AS "dpjp",
      EXISTS (
        SELECT 1 FROM "medicalrecord"."konsultasi" c
         WHERE c."kunjungan_id" = ${kunjunganId}::uuid AND c."deleted_at" IS NULL
           AND ${pegawaiId}::uuid IN (c."diterima_pegawai_id", c."konsultan_pegawai_id")
      ) AS "rawat_bersama",
      EXISTS (
        SELECT 1 FROM "medicalrecord"."resep_item_instruksi" i
         WHERE i."kunjungan_id" = ${kunjunganId}::uuid AND i."dokter_pegawai_id" = ${pegawaiId}::uuid
      ) AS "memberi_instruksi",
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('dariKelas', m."dari_kelas", 'keKelas', m."ke_kelas", 'selesaiAt', m."selesai_at"))
          FROM "encounter"."mutasi" m
         WHERE m."kunjungan_id" = ${kunjunganId}::uuid AND m."status"::text IN ('Diajukan', 'Selesai')
      ), '[]'::jsonb) AS "pindah",
      (
        SELECT r."area_rawat"::text FROM "encounter"."spri" s
          JOIN "encounter"."kunjungan" r ON r."id" = s."ri_kunjungan_id"
         WHERE s."kunjungan_id" = ${kunjunganId}::uuid AND s."status" = 'Dikonsumsi' AND s."deleted_at" IS NULL
           AND r."status" <> 'Cancelled' AND r."deleted_at" IS NULL
         ORDER BY s."created_at" DESC LIMIT 1
      ) AS "area_lanjutan",
      ARRAY(
        SELECT DISTINCT l."area_rawat"::text FROM "encounter"."kunjungan" l
         WHERE l."patient_id" = ${patientId}::uuid AND l."id" <> ${kunjunganId}::uuid
           AND l."status" = 'InService' AND l."deleted_at" IS NULL
      ) AS "area_lain",
      (
        SELECT MAX(a."berakhir_at") FROM "auth"."akses_darurat" a
         WHERE a."user_id" = ${userId}::uuid AND a."patient_id" = ${patientId}::uuid
      ) AS "darurat_sampai",
      EXISTS (
        SELECT 1 FROM "encounter"."bed_allocation" b
         WHERE b."kunjungan_id" = ${kunjunganId}::uuid AND b."status" = 'Occupied'
      ) AS "memegang_bed",
      (SELECT t."mode" FROM "auth"."penegakan_akses" t ORDER BY t."dicatat_at" DESC, t."id" DESC LIMIT 1) AS "mode"
  `;
  return baris;
}
