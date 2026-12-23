INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'antrean.farmasi', 'read', 'antrean.farmasi:read', 'Antrean — Loket Farmasi — Lihat', 'antrean'),
  (gen_random_uuid(), 'antrean.farmasi', 'create', 'antrean.farmasi:create', 'Antrean — Loket Farmasi — Buka', 'antrean'),
  (gen_random_uuid(), 'antrean.farmasi', 'update', 'antrean.farmasi:update', 'Antrean — Loket Farmasi — Panggil dan Tutup', 'antrean'),
  (gen_random_uuid(), 'antrean.displayfarmasi', 'read', 'antrean.displayfarmasi:read', 'Antrean — Layar Display Farmasi (Nama Pasien) — Lihat', 'antrean')
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "auth"."roles" ("id","key","nama","deskripsi","unit_scoped","is_active","created_at","updated_at") VALUES
  (gen_random_uuid(), 'DisplayFarmasi', 'Layar Antrean Farmasi', 'Akun layar TV farmasi: membaca nomor panggilan dan nama pasien', true, true, now(), now())
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p
    ON p."kode" IN ('antrean.farmasi:read', 'antrean.farmasi:create', 'antrean.farmasi:update', 'antrean.displayfarmasi:read')
 WHERE r."key" = 'Admin'
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p
    ON p."kode" IN ('antrean.farmasi:read', 'antrean.farmasi:create', 'antrean.farmasi:update')
 WHERE r."key" = 'Apoteker'
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."kode" IN ('antrean.view:read', 'antrean.display:read', 'antrean.displayfarmasi:read')
 WHERE r."key" = 'DisplayFarmasi'
ON CONFLICT DO NOTHING;
