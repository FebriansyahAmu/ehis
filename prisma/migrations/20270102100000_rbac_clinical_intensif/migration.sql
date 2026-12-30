INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'clinical.intensif', 'read', 'clinical.intensif:read', 'Perawatan Intensif — Lihat', 'clinical'),
  (gen_random_uuid(), 'clinical.intensif', 'create', 'clinical.intensif:create', 'Perawatan Intensif — Tambah', 'clinical'),
  (gen_random_uuid(), 'clinical.intensif', 'update', 'clinical.intensif:update', 'Perawatan Intensif — Ubah', 'clinical')
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT rp."role_id", baru."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" lama ON lama."id" = rp."permission_id" AND lama."resource" = 'clinical.ri'
  JOIN "auth"."permissions" baru ON baru."resource" = 'clinical.intensif' AND baru."action" = lama."action"
ON CONFLICT DO NOTHING;
