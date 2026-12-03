-- RBAC modul EHIS E-Klaim — resource SENDIRI `eklaim.*` (docs/EKLAIM-WS-CONTRACTS.md §5, EG-07).
-- Dulu seluruh modul menumpang `billing.klaim`. Pola MODUL ≠ DATA (sama dengan bpjs.view/inventory.view):
-- `eklaim.view` = melihat modul & worklist; resource lain = hak aksi yang JUGA dicek API.
--   eklaim.koding     read (cari kode) · create (buat klaim) · update (data klaim, koding, SITB)
--   eklaim.grouping   update (grouping, final/re-edit iDRG & INA-CBG, import)
--   eklaim.final      update (final/re-edit klaim, hapus klaim belum diproses)
--   eklaim.kirim      create (kirim individual/kolektif)
--   eklaim.monitor    read (segarkan status BPJS lewat WS) · update (catat status BPJS manual)
--   eklaim.catatan    create/update/delete (catatan & komentar internal)
--   eklaim.konfigurasi read/update (URL, kunci tulis-saja, kode tarif) — Admin saja
-- Idempoten (ON CONFLICT DO NOTHING). Terapkan: `prisma db execute` + `migrate resolve --applied`.

-- ── Permissions (resource:action) ──
INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'eklaim.view',        'read',   'eklaim.view:read',          'E-Klaim — Akses Modul & Worklist — Lihat',     'eklaim'),
  (gen_random_uuid(), 'eklaim.koding',      'read',   'eklaim.koding:read',        'E-Klaim — Koding — Cari Kode',                 'eklaim'),
  (gen_random_uuid(), 'eklaim.koding',      'create', 'eklaim.koding:create',      'E-Klaim — Koding — Buat Klaim',                'eklaim'),
  (gen_random_uuid(), 'eklaim.koding',      'update', 'eklaim.koding:update',      'E-Klaim — Koding — Ubah Data & Koding',        'eklaim'),
  (gen_random_uuid(), 'eklaim.grouping',    'update', 'eklaim.grouping:update',    'E-Klaim — Grouping & Final iDRG/INA-CBG',      'eklaim'),
  (gen_random_uuid(), 'eklaim.final',       'update', 'eklaim.final:update',       'E-Klaim — Final / Re-edit / Hapus Klaim',      'eklaim'),
  (gen_random_uuid(), 'eklaim.kirim',       'create', 'eklaim.kirim:create',       'E-Klaim — Kirim Klaim',                        'eklaim'),
  (gen_random_uuid(), 'eklaim.monitor',     'read',   'eklaim.monitor:read',       'E-Klaim — Status BPJS — Segarkan',             'eklaim'),
  (gen_random_uuid(), 'eklaim.monitor',     'update', 'eklaim.monitor:update',     'E-Klaim — Status BPJS — Catat Manual',         'eklaim'),
  (gen_random_uuid(), 'eklaim.catatan',     'create', 'eklaim.catatan:create',     'E-Klaim — Catatan & Komentar — Tulis',         'eklaim'),
  (gen_random_uuid(), 'eklaim.catatan',     'update', 'eklaim.catatan:update',     'E-Klaim — Catatan & Komentar — Ubah',          'eklaim'),
  (gen_random_uuid(), 'eklaim.catatan',     'delete', 'eklaim.catatan:delete',     'E-Klaim — Catatan & Komentar — Hapus',         'eklaim'),
  (gen_random_uuid(), 'eklaim.konfigurasi', 'read',   'eklaim.konfigurasi:read',   'E-Klaim — Konfigurasi Konektor — Lihat',       'eklaim'),
  (gen_random_uuid(), 'eklaim.konfigurasi', 'update', 'eklaim.konfigurasi:update', 'E-Klaim — Konfigurasi Konektor — Ubah',        'eklaim')
ON CONFLICT ("kode") DO NOTHING;

-- ── Admin: semua eklaim.* ──
INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id" FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."modul" = 'eklaim'
  WHERE r."key" = 'Admin'
ON CONFLICT DO NOTHING;

-- ── Paritas akses (tanpa kejutan saat deploy) ──
-- Pemetaan dari hak lama `billing.klaim:*` (yang dulu dicek tampilan E-Klaim):
--   read   → lihat modul, cari kode, segarkan status BPJS
--   create → buat klaim, kirim klaim
--   update → ubah data & koding, grouping, final/hapus, catat status manual, catatan
-- Konfigurasi konektor TIDAK diturunkan (Admin saja; berikan sengaja lewat Mapping Hub → RBAC).
INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT DISTINCT rp."role_id", p."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" k ON k."id" = rp."permission_id" AND k."kode" = 'billing.klaim:read'
  JOIN "auth"."permissions" p ON p."kode" IN ('eklaim.view:read', 'eklaim.koding:read', 'eklaim.monitor:read')
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT DISTINCT rp."role_id", p."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" k ON k."id" = rp."permission_id" AND k."kode" = 'billing.klaim:create'
  JOIN "auth"."permissions" p ON p."kode" IN ('eklaim.koding:create', 'eklaim.kirim:create')
ON CONFLICT DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT DISTINCT rp."role_id", p."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" k ON k."id" = rp."permission_id" AND k."kode" = 'billing.klaim:update'
  JOIN "auth"."permissions" p ON p."kode" IN (
    'eklaim.koding:update', 'eklaim.grouping:update', 'eklaim.final:update', 'eklaim.monitor:update',
    'eklaim.catatan:create', 'eklaim.catatan:update', 'eklaim.catatan:delete'
  )
ON CONFLICT DO NOTHING;
