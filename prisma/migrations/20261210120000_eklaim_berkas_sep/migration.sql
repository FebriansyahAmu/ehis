-- Berkas klaim: jenis baru "sep" (Surat Elegibilitas Peserta) — ditarik dari data SEP tersimpan di EHIS
-- atau diunggah (cetakan SEP bertanda tangan peserta). Hanya memperluas CHECK; data lama tidak berubah.

ALTER TABLE "eklaim"."berkas" DROP CONSTRAINT "berkas_jenis_chk";
ALTER TABLE "eklaim"."berkas" ADD CONSTRAINT "berkas_jenis_chk" CHECK ("jenis" IN (
    'sep', 'resume_medis', 'laboratorium', 'radiologi', 'cppt', 'triase', 'tagihan', 'klaim_eklaim',
    'laporan_operasi', 'resep_obat', 'surat_rujukan', 'kartu_identitas', 'penunjang_lain', 'lain_lain'));
