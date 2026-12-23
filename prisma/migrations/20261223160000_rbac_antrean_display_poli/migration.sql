INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'antrean.displaypoli', 'read', 'antrean.displaypoli:read', 'Antrean — Layar Display Poliklinik (Nama Pasien) — Lihat', 'antrean')
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "auth"."roles" ("id","key","nama","deskripsi","unit_scoped","is_active","created_at","updated_at") VALUES
  (gen_random_uuid(), 'DisplayPoli', 'Layar Antrean Poliklinik', 'Akun layar TV poliklinik: membaca nomor panggilan dan nama pasien', true, true, now(), now())
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."kode" = 'antrean.displaypoli:read'
 WHERE r."key" = 'Admin'
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT DISTINCT rp."role_id", p."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" k ON k."id" = rp."permission_id" AND k."kode" = 'registration.loket:read'
  JOIN "auth"."permissions" p ON p."kode" = 'antrean.displaypoli:read'
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."kode" IN ('antrean.view:read', 'antrean.display:read', 'antrean.displaypoli:read')
 WHERE r."key" = 'DisplayPoli'
ON CONFLICT DO NOTHING;
