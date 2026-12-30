ALTER TABLE "master"."organization" ADD COLUMN "override_alamat" BOOLEAN NOT NULL DEFAULT false;

UPDATE "master"."organization" u
SET "override_alamat" = true
WHERE u."is_root" = false
  AND btrim(concat(u."alamat", u."kode_pos", u."provinsi_nama", u."kota_nama", u."kecamatan_nama", u."kelurahan_nama", u."kelurahan_kode")) <> ''
  AND NOT EXISTS (
    SELECT 1
    FROM "master"."organization" rs
    WHERE rs."is_root" = true
      AND rs."deleted_at" IS NULL
      AND coalesce(btrim(rs."alamat"), '') = coalesce(btrim(u."alamat"), '')
      AND coalesce(btrim(rs."kode_pos"), '') = coalesce(btrim(u."kode_pos"), '')
      AND coalesce(btrim(rs."provinsi_nama"), '') = coalesce(btrim(u."provinsi_nama"), '')
      AND coalesce(btrim(rs."kota_nama"), '') = coalesce(btrim(u."kota_nama"), '')
      AND coalesce(btrim(rs."kecamatan_nama"), '') = coalesce(btrim(u."kecamatan_nama"), '')
      AND coalesce(btrim(rs."kelurahan_nama"), '') = coalesce(btrim(u."kelurahan_nama"), '')
      AND coalesce(btrim(rs."kelurahan_kode"), '') = coalesce(btrim(u."kelurahan_kode"), '')
  );

UPDATE "master"."organization" u
SET "alamat" = rs."alamat",
    "rt_rw" = rs."rt_rw",
    "kode_pos" = rs."kode_pos",
    "provinsi_kode" = rs."provinsi_kode",
    "provinsi_nama" = rs."provinsi_nama",
    "kota_kode" = rs."kota_kode",
    "kota_nama" = rs."kota_nama",
    "kecamatan_kode" = rs."kecamatan_kode",
    "kecamatan_nama" = rs."kecamatan_nama",
    "kelurahan_kode" = rs."kelurahan_kode",
    "kelurahan_nama" = rs."kelurahan_nama",
    "version" = u."version" + 1,
    "updated_at" = now()
FROM "master"."organization" rs
WHERE rs."is_root" = true
  AND rs."deleted_at" IS NULL
  AND u."is_root" = false
  AND u."deleted_at" IS NULL
  AND u."override_alamat" = false
  AND (u."alamat", u."rt_rw", u."kode_pos", u."provinsi_kode", u."provinsi_nama", u."kota_kode", u."kota_nama", u."kecamatan_kode", u."kecamatan_nama", u."kelurahan_kode", u."kelurahan_nama")
    IS DISTINCT FROM
    (rs."alamat", rs."rt_rw", rs."kode_pos", rs."provinsi_kode", rs."provinsi_nama", rs."kota_kode", rs."kota_nama", rs."kecamatan_kode", rs."kecamatan_nama", rs."kelurahan_kode", rs."kelurahan_nama");

UPDATE "master"."location"
SET "override_alamat" = false
WHERE "override_alamat" = true
  AND btrim(concat("alamat", "kode_pos", "provinsi_nama", "kota_nama", "kecamatan_nama", "kelurahan_nama", "kelurahan_kode")) = '';
