INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."kode" = 'clinical.intensif:create'
 WHERE r."nama" = 'Perawat'
ON CONFLICT DO NOTHING;
