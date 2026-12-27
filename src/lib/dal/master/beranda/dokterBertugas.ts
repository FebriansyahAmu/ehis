import { Prisma } from "@/generated/prisma/client";

export const DOKTER_BERTUGAS = Prisma.sql`master.dokter x WHERE x.deleted_at IS NULL AND x.status_praktik = 'Aktif'
  AND EXISTS (SELECT 1 FROM master.pegawai p WHERE p.id = x.pegawai_id AND p.deleted_at IS NULL AND p.is_active)`;
