INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'antrean.view',       'read',   'antrean.view:read',         'Antrean — Akses Modul — Lihat',              'antrean'),
  (gen_random_uuid(), 'antrean.antrean',    'read',   'antrean.antrean:read',      'Antrean — Daftar Antrean — Lihat',           'antrean'),
  (gen_random_uuid(), 'antrean.antrean',    'update', 'antrean.antrean:update',    'Antrean — Daftar Antrean — Panggil/Layani',  'antrean'),
  (gen_random_uuid(), 'antrean.antrean',    'delete', 'antrean.antrean:delete',    'Antrean — Daftar Antrean — Batalkan',        'antrean'),
  (gen_random_uuid(), 'antrean.loket',      'read',   'antrean.loket:read',        'Antrean — Loket — Lihat',                    'antrean'),
  (gen_random_uuid(), 'antrean.loket',      'create', 'antrean.loket:create',      'Antrean — Loket — Buka',                     'antrean'),
  (gen_random_uuid(), 'antrean.loket',      'update', 'antrean.loket:update',      'Antrean — Loket — Tutup',                    'antrean'),
  (gen_random_uuid(), 'antrean.pengaturan', 'read',   'antrean.pengaturan:read',   'Antrean — Pengaturan — Lihat',               'antrean'),
  (gen_random_uuid(), 'antrean.pengaturan', 'create', 'antrean.pengaturan:create', 'Antrean — Pengaturan — Tambah',              'antrean'),
  (gen_random_uuid(), 'antrean.pengaturan', 'update', 'antrean.pengaturan:update', 'Antrean — Pengaturan — Ubah',                'antrean'),
  (gen_random_uuid(), 'antrean.pengaturan', 'delete', 'antrean.pengaturan:delete', 'Antrean — Pengaturan — Hapus',               'antrean'),
  (gen_random_uuid(), 'antrean.monitoring', 'read',   'antrean.monitoring:read',   'Antrean — Monitoring Task BPJS — Lihat',     'antrean'),
  (gen_random_uuid(), 'antrean.monitoring', 'update', 'antrean.monitoring:update', 'Antrean — Monitoring Task BPJS — Koreksi',   'antrean'),
  (gen_random_uuid(), 'antrean.anjungan',   'read',   'antrean.anjungan:read',     'Antrean — Anjungan (APM) — Lihat',           'antrean'),
  (gen_random_uuid(), 'antrean.anjungan',   'create', 'antrean.anjungan:create',   'Antrean — Anjungan (APM) — Ambil Nomor',     'antrean'),
  (gen_random_uuid(), 'antrean.display',    'read',   'antrean.display:read',      'Antrean — Layar Display — Lihat',            'antrean')
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "auth"."roles" ("id","key","nama","deskripsi","unit_scoped","is_active","created_at","updated_at") VALUES
  (gen_random_uuid(), 'Anjungan', 'Anjungan Mandiri (APM)', 'Akun mesin anjungan: hanya mengambil nomor dan check-in', true, true, now(), now()),
  (gen_random_uuid(), 'Display',  'Layar Antrean',          'Akun layar TV antrean: hanya membaca nomor panggilan',    true, true, now(), now())
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."modul" = 'antrean'
 WHERE r."key" = 'Admin'
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT DISTINCT rp."role_id", p."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" k ON k."id" = rp."permission_id" AND k."kode" = 'registration.loket:read'
  JOIN "auth"."permissions" p ON p."modul" = 'antrean'
   AND (p."action" = 'read' OR p."resource" IN ('antrean.antrean', 'antrean.loket', 'antrean.anjungan') OR p."kode" = 'antrean.monitoring:update')
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON
       (r."key" = 'Anjungan' AND p."kode" IN ('antrean.view:read', 'antrean.anjungan:read', 'antrean.anjungan:create'))
    OR (r."key" = 'Display'  AND p."kode" IN ('antrean.view:read', 'antrean.display:read'))
    OR (r."key" = 'Apoteker' AND p."kode" IN ('antrean.antrean:read', 'antrean.antrean:update'))
ON CONFLICT DO NOTHING;
