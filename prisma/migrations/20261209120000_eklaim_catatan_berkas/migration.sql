-- C-A23 catatan & komentar klaim (C-S10) + C-A26 berkas klaim (C-S09) + RBAC eklaim.berkas.
-- Data internal RS; tidak dikirim ke E-Klaim. Terapkan: `prisma db execute --file …` + `migrate resolve --applied`.

-- ── C-S10 catatan & komentar ────────────────────────────────────────────────
-- Balasan komentar = baris anak (parent_id) berjenis komentar, topik disalin dari induk.
CREATE TABLE "eklaim"."catatan" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "parent_id" UUID,
    "jenis" TEXT NOT NULL,
    "topik" TEXT NOT NULL DEFAULT 'umum',
    "isi" TEXT NOT NULL,
    "author_nama" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "peran" TEXT NOT NULL,
    "disematkan" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT,
    "selesai_oleh" TEXT,
    "selesai_at" TIMESTAMPTZ(3),
    "diubah_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "catatan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "catatan_jenis_chk" CHECK ("jenis" IN ('catatan', 'komentar')),
    CONSTRAINT "catatan_topik_chk" CHECK ("topik" IN ('umum', 'koding_idrg', 'koding_inacbg', 'tarif_rs', 'berkas')),
    CONSTRAINT "catatan_isi_chk" CHECK (char_length("isi") BETWEEN 1 AND 2000),
    CONSTRAINT "catatan_status_chk" CHECK ("status" IS NULL OR "status" IN ('terbuka', 'selesai'))
);

CREATE INDEX "catatan_klaim_id_created_at_idx" ON "eklaim"."catatan" ("klaim_id", "created_at");
CREATE INDEX "catatan_parent_id_idx" ON "eklaim"."catatan" ("parent_id");

ALTER TABLE "eklaim"."catatan" ADD CONSTRAINT "catatan_klaim_id_fkey"
    FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "eklaim"."catatan" ADD CONSTRAINT "catatan_parent_id_fkey"
    FOREIGN KEY ("parent_id") REFERENCES "eklaim"."catatan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── C-S09 berkas klaim ──────────────────────────────────────────────────────
-- sumber: rme (ditarik dari rekam medis EHIS) · eklaim (PDF claim_print) · unggahan (berkas pengguna).
-- Berkas rme/eklaim = SATU baris hidup per jenis (tarik ulang memperbarui isi, versi naik, keterangan tetap).
CREATE TABLE "eklaim"."berkas" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "sumber" TEXT NOT NULL,
    "nama_file" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "hash_isi" TEXT NOT NULL,
    "sumber_hash" TEXT,
    "sumber_ringkas" TEXT,
    "tte_status" TEXT,
    "keterangan" TEXT,
    "versi" INTEGER NOT NULL DEFAULT 1,
    "dibuat_oleh" TEXT NOT NULL,
    "dibuat_oleh_user_id" UUID,
    "diperbarui_oleh" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "dihapus_oleh" TEXT,

    CONSTRAINT "berkas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "berkas_sumber_chk" CHECK ("sumber" IN ('rme', 'eklaim', 'unggahan')),
    CONSTRAINT "berkas_jenis_chk" CHECK ("jenis" IN (
        'resume_medis', 'laboratorium', 'radiologi', 'cppt', 'triase', 'tagihan', 'klaim_eklaim',
        'laporan_operasi', 'resep_obat', 'surat_rujukan', 'kartu_identitas', 'penunjang_lain', 'lain_lain')),
    CONSTRAINT "berkas_ukuran_chk" CHECK ("ukuran" > 0),
    CONSTRAINT "berkas_keterangan_chk" CHECK ("keterangan" IS NULL OR char_length("keterangan") <= 500),
    CONSTRAINT "berkas_tte_chk" CHECK ("tte_status" IS NULL OR "tte_status" IN ('ber_tte', 'tanpa_tte'))
);

CREATE INDEX "berkas_klaim_id_created_at_idx" ON "eklaim"."berkas" ("klaim_id", "created_at");
CREATE UNIQUE INDEX "berkas_tarik_uniq" ON "eklaim"."berkas" ("klaim_id", "jenis")
    WHERE "deleted_at" IS NULL AND "sumber" IN ('rme', 'eklaim');

ALTER TABLE "eklaim"."berkas" ADD CONSTRAINT "berkas_klaim_id_fkey"
    FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Isi berkas terpisah (daftar tidak memuat bita). AES-256-GCM: iv(12) ‖ tag(16) ‖ ciphertext.
CREATE TABLE "eklaim"."berkas_isi" (
    "berkas_id" UUID NOT NULL,
    "isi_enc" BYTEA NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "berkas_isi_pkey" PRIMARY KEY ("berkas_id")
);

ALTER TABLE "eklaim"."berkas_isi" ADD CONSTRAINT "berkas_isi_berkas_id_fkey"
    FOREIGN KEY ("berkas_id") REFERENCES "eklaim"."berkas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── RBAC eklaim.berkas ──────────────────────────────────────────────────────
-- Lihat & unduh berkas = eklaim.view:read (dicatat log akses rekam medis, domain eklaim-berkas).
INSERT INTO "auth"."permissions" ("id","resource","action","kode","nama","modul") VALUES
  (gen_random_uuid(), 'eklaim.berkas', 'create', 'eklaim.berkas:create', 'E-Klaim — Berkas Klaim — Tarik & Unggah', 'eklaim'),
  (gen_random_uuid(), 'eklaim.berkas', 'update', 'eklaim.berkas:update', 'E-Klaim — Berkas Klaim — Ubah Keterangan', 'eklaim'),
  (gen_random_uuid(), 'eklaim.berkas', 'delete', 'eklaim.berkas:delete', 'E-Klaim — Berkas Klaim — Hapus', 'eklaim')
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT r."id", p."id" FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."resource" = 'eklaim.berkas'
  WHERE r."key" = 'Admin'
ON CONFLICT DO NOTHING;

-- Paritas: pemegang hak ubah koding (koder/tim klaim) mengelola berkas klaim.
INSERT INTO "auth"."role_permissions" ("role_id","permission_id")
SELECT DISTINCT rp."role_id", p."id"
  FROM "auth"."role_permissions" rp
  JOIN "auth"."permissions" k ON k."id" = rp."permission_id" AND k."kode" = 'eklaim.koding:update'
  JOIN "auth"."permissions" p ON p."resource" = 'eklaim.berkas'
ON CONFLICT DO NOTHING;
