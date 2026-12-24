INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'antrean.anjunganfarmasi', 'read', 'antrean.anjunganfarmasi:read', 'Antrean — Anjungan Farmasi — Lihat', 'antrean'),
  (gen_random_uuid(), 'antrean.anjunganfarmasi', 'create', 'antrean.anjunganfarmasi:create', 'Antrean — Anjungan Farmasi — Ambil Nomor', 'antrean')
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "auth"."roles" ("id","key","nama","deskripsi","unit_scoped","is_active","created_at","updated_at") VALUES
  (gen_random_uuid(), 'AnjunganFarmasi', 'Anjungan Farmasi', 'Akun mesin anjungan farmasi: hanya mengambil nomor farmasi', true, true, now(), now())
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."resource" = 'antrean.anjunganfarmasi'
 WHERE r."key" IN ('Admin', 'Apoteker', 'AnjunganFarmasi')
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."kode" = 'antrean.view:read'
 WHERE r."key" IN ('Apoteker', 'AnjunganFarmasi')
ON CONFLICT DO NOTHING;
