ALTER TYPE "master"."LocationType" ADD VALUE IF NOT EXISTS 'ICCU';
ALTER TYPE "master"."LocationType" ADD VALUE IF NOT EXISTS 'NICU';
ALTER TYPE "master"."LocationType" ADD VALUE IF NOT EXISTS 'PICU';
ALTER TYPE "master"."LocationType" ADD VALUE IF NOT EXISTS 'Intensif_Lain';
ALTER TYPE "encounter"."KelasRawat" ADD VALUE IF NOT EXISTS 'ICCU';
ALTER TYPE "encounter"."KelasRawat" ADD VALUE IF NOT EXISTS 'NICU';
ALTER TYPE "encounter"."KelasRawat" ADD VALUE IF NOT EXISTS 'PICU';
ALTER TYPE "encounter"."KelasRawat" ADD VALUE IF NOT EXISTS 'Intensif_Lain';
