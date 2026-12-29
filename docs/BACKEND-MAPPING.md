# Backend — Mapping Hub (`/ehis-master/mapping`)

> **Progress tracker semua relasi N:N antar entitas master** yang di-host di hub tunggal
> `/ehis-master/mapping` (Opsi A — Mapping Hub Terpadu, CLAUDE.md §Architecture). Setiap sub-pane =
> satu jenis edge. Dokumen ini = satu-pintu status **backend** per sub-pane: tabel, endpoint, lapisan,
> RBAC, dan sisa pekerjaan.
>
> **Acuan kontrak:** [BACKEND-FLOWS.md](BACKEND-FLOWS.md) (layering/error/DoD) · [API-RULES.md](API-RULES.md)
> (resep endpoint + SSR-hybrid §6.1) · [BACKEND-MASTER-SUMBER-DAYA.md](BACKEND-MASTER-SUMBER-DAYA.md)
> (Pegawai/Ruangan/Dokter) · [BACKEND-MASTER-KATALOG-KLINIS.md](BACKEND-MASTER-KATALOG-KLINIS.md)
> (Tindakan/ICD/Lab). Federasi tarif/billable → [TODO-CHARGEMASTER.md](../.docs/TODO-CHARGEMASTER.md).

---

## 🧭 Konvensi arsitektur (berlaku semua edge)

- **Tabel join berdiri-sendiri** (BUKAN polymorphic). Tiap pasangan entitas punya tabel sendiri
  (`PenugasanRuangan`, `LayananUnit`, `LayananUnitLab`, …). Penyatuan ditunda sampai federasi
  chargemaster (TODO-CHARGEMASTER CM2/CM5). Lihat memori `project_lab_catalog_model`.
- **Join row** (FLOWS §9): uuid v7 · timestamptz · **HARD delete** (tak ada soft-delete/version) ·
  `@@unique([a, b])` → **grant idempoten** (POST ulang = no-op, 200 bukan 201) · FK `onDelete: Restrict`.
- **Edge DTO ramping**: id + pasangan id + **kode** entitas (dibaca via join, mis. `ruanganKode`) →
  FE matriks nge-key kolom by kode tanpa lookup id→kode terpisah.
- **Service `list` ACTOR-LESS** → dipanggil langsung Server Component (SSR-hybrid §6.1): first-paint
  via Service, CUD via `/api/v1` di client. `prefetched` flag → fallback client fetch (degradasi anggun).
- **RBAC**: mayoritas pane di-gate **`master.mapping`** (read/update). Pengecualian: SDM pakai
  `master.penugasan-ruangan` (granular). **Konsumen klinis** (mis. `tindakan-tersedia`) di-gate
  `clinical.*`, BUKAN `master.*` — perawat/dokter tak punya hak master.

---

## 📊 Status backend per sub-pane

| # | Sub-pane | Edge | Tabel | Endpoint | RBAC | Status |
|---|----------|------|-------|----------|------|--------|
| 1 | **SDM Assignment** | Pegawai ⇄ Location | `master.PenugasanRuangan` | `/master/penugasan-ruangan` (+`/:id`) | `master.penugasan-ruangan` | ✅ **DB** |
| 2 | **Layanan Unit** | Tindakan ⇄ Location · Lab ⇄ Location · Rad ⇄ Location | `master.LayananUnit` · `master.LayananUnitLab` · `master.LayananUnitRad` | `GET` · `PATCH /master/layanan-unit` (satu endpoint untuk ketiganya) · `/master/tindakan-tersedia` | `master.mapping` · klinis: `clinical.tindakan` | ✅ **DB** |
| 3 | **RBAC** | Role ⇄ Permission | `auth.role_permissions` | `/auth/rbac` · `/auth/rbac/:roleKey` | `master.mapping` | ✅ **DB** |
| 4 | **Kewenangan Klinis** | Dokter ⇄ Tindakan | — (roster dokter real; edge belum) | roster: `/master/dokter` · grant: **belum** | `master.mapping` | 🟡 **Partial** (roster DB, edge mock) |
| 5 | **Tarif** (3 sub-tab) | **Matriks** Tindakan·Lab·Rad × Penjamin × Jenis Ruangan · **Ruang Rawat** Kelas × Penjamin/hari · **Administrasi** Unit × Penjamin | `master.TarifTindakan` · `master.TarifLabTest` · `master.TarifRadCatalog` · `master.TarifKamar` · `master.TarifAdministrasi` | `/master/tarif-tindakan` · `/tarif-lab-test` · `/tarif-rad-catalog` · `/tarif-kamar` · `/tarif-administrasi` (+`/:id`) | `master.tarif` | ✅ **DB** |
| 6 | **Ketersediaan Farmasi** | Obat ⇄ Location · BMHP ⇄ Location | `master.FormulariumObat` · `master.FormulariumBmhp` | `GET` · `PATCH /master/ketersediaan-farmasi` (satu endpoint untuk keduanya) · `/master/obat-tersedia` · `/master/bmhp-tersedia` | `master.mapping` | ✅ **DB** |
| 7 | ~~Distribusi Obat~~ | — | — | — | — | ❌ **Dihapus** → modul `/ehis-inventory` (Distribusi) |
| 8 | **Penjamin × Ruangan** | Kode SMF/Ruangan BPJS ⇄ Ruangan RS | — | — | — | 📋 **Mock** |

Legenda: ✅ **DB** = persist nyata layered · 🟡 **Partial** = sebagian wired · 📋 **Mock** = FE `*Shared.ts` (skema 1:1 target, swap saat backend siap).

---

## 1. SDM Assignment — Pegawai ⇄ Location ✅

- **Tabel** `master.PenugasanRuangan` (join N:M Pegawai⇄Location, hard-delete, idempoten).
- **Endpoint** `GET/POST /master/penugasan-ruangan` + `DELETE /:id` — RBAC granular **`master.penugasan-ruangan`** (read/create/delete).
- **Lapisan** schemas/DAL/Service (`list` actor-less) + client `lib/api/penugasanRuangan.ts`.
- **FE** [Mapping Hub → SDM Assignment](../src/components/master/mapping/sdm/) — tree Unit→Ruangan, assign **per-ruangan**, optimistik POST/DELETE + toast, SSR-hybrid. Roster dokter+pegawai REAL dari API (mock dihapus).
- **Selesai** 2026-06-06 ([DONE.md](../.claude/DONE.md)).

## 2. Layanan Unit — Tindakan/Lab/Rad ⇄ Location ✅

Matriks **terpadu**: baris = Tindakan (Katalog Tindakan) **+** grup "Tindakan Laboratorium" (Katalog Lab)
**+** grup "Tindakan Radiologi" (Katalog Radiologi); kolom = Location (Ruangan) aktif. **Tiga** tabel **paralel**, satu UI.

- **Tabel** `master.LayananUnit` (Tindakan⇄Location) · `master.LayananUnitLab` (LabTest⇄Location) · `master.LayananUnitRad` (RadCatalog⇄Location) — semua hard-delete join, `@@unique`, idempoten.
- **Endpoint** (gate **`master.mapping`** read/update):
  - `GET /master/layanan-unit` — ruangan aktif beserta jalur unitnya, dan semua layanan aktif beserta ruangannya, dalam satu jawaban.
  - `PATCH /master/layanan-unit` — `{ boleh, baris: [{ jenis, id, ruanganIds }] }`, paling banyak 5.000 tautan, satu transaksi. Jawabannya hanya tautan yang benar-benar bertambah atau terlepas, dan itulah yang dipakai Urungkan.
  - `GET /master/tindakan-tersedia` — **konsumen klinis** (gate `clinical.tindakan:read`), lihat §Konsumen Klinis.
- **Aturan** ([jenis.ts](../src/lib/master/matriks/jenis.ts), dipakai layar dan server): lab hanya di ruangan Laboratorium, radiologi hanya di Radiologi, tindakan di semua ruangan pelayanan. Gudang, depo, troli, dan persediaan ruangan tidak menjadi kolom, kecuali terlanjur ditautkan. Menambah diperiksa, melepas selalu diterima supaya tautan yang keliru bisa dibuang.
- **Lapisan bersama** `matriks/` di tiap lapisan, dipakai juga oleh Ketersediaan Farmasi (§6): [skema](../src/lib/schemas/master/matriks/matriks.ts) · [matriksDal](../src/lib/dal/master/matriks/matriksDal.ts) · [matriksService](../src/lib/services/master/matriks/matriksService.ts) (`makeMatriksService({ jenis })`) · [klien](../src/lib/api/master/matriks/matriks.ts). `layananUnitService`, `layananUnitLabService`, dan `layananUnitRadService` hanya melayani pembacaan klinis (`*-tersedia`).
- **FE** [matriks/](../src/components/master/mapping/matriks/), dipasang oleh [LayananUnitPane](../src/components/master/mapping/layanan/LayananUnitPane.tsx) yang hanya berisi teks dan alamatnya. Yang bergulir ke samping hanya matriksnya, dengan kepala, nama baris, dan judul kelompok yang tetap terlihat. Di bawah 1.024 px tampilan bawaannya **Per ruangan** (daftar kartu). Pilih semua per ruangan, per baris, atau per kelompok terkirim sebagai satu permintaan; melepas 10 tautan atau lebih minta konfirmasi. Tombol panah, Home, dan End berpindah sel ([useNavigasiSel](../src/components/master/mapping/matriks/tabel/useNavigasiSel.ts)). Hitungan dan perubahan di [peta.ts](../src/lib/master/matriks/peta.ts), saringan di [tampilan.ts](../src/lib/master/matriks/tampilan.ts), keduanya murni dan beruji. Panel kolom [PanelKolom](../src/components/master/mapping/kolom/PanelKolom.tsx) hanya tampil bila ruangannya lebih dari 6; sampai 6 ruangan lebar kolomnya menyesuaikan kartu.
- **Tinggi layar**: pada layar minimal 1.024 × 864 px (varian `pas-layar` di [globals.css](../src/app/globals.css)) matriks mengisi sisa layar. Di bawah itu halamannya bergulir ke bawah dan tinggi matriks dibatasi 36 rem. Tanpa batas itu kepala tabelnya tidak lagi menempel.
- **Selesai** 2026-06-12 (Tindakan + Lab + select-all + tindakan-tersedia). **Radiologi federasi + grup collapsible: 2026-06-17.**

## 3. RBAC — Role ⇄ Permission ✅

- **Tabel** `auth.role_permissions` (+ `auth.permissions` katalog; seed via migrasi `*_seed_rbac` dst).
- **Endpoint** `GET /auth/rbac` (snapshot semua role+permission) · `PATCH /auth/rbac/:roleKey` (set grant per role) — gate **`master.mapping`** (RBAC editor = bagian Mapping Hub).
- **FE** [rbac/](../src/components/master/mapping/rbac/) — pohon permission per modul (`rbacShared.ts` = sumber kebenaran katalog), tulis grant per role. Generator seed: [prisma/scripts/gen-rbac-seed.mjs](../prisma/scripts/gen-rbac-seed.mjs).
- **Catatan** RBAC modul + ABAC unit-scope ditegakkan (RBAC-MODUL Fase 4, [TODO-RBAC-MODUL.md](../.docs/TODO-RBAC-MODUL.md)). Sumber kebenaran runtime = tabel `role_permissions` (yang ditulis pane ini); seed migrasi hanya default awal.

## 4. Kewenangan Klinis — Dokter ⇄ Tindakan 🟡

- **Roster dokter REAL** dari `/master/dokter` (SSR-hybrid; [KewenanganPane](../src/components/master/mapping/kewenangan/KewenanganPane.tsx) `listDokter`). Mock dokter sudah dihapus.
- **Edge Dokter↔Tindakan masih MOCK** — [KewenanganMatrix](../src/components/master/mapping/kewenangan/KewenanganMatrix.tsx) baca `tindakanMock` (kolom tindakan) & belum ada tabel/endpoint grant persist.
- **Sisa**: tabel join `master.KewenanganKlinis` (Dokter⇄Tindakan, pola `LayananUnit`) + endpoint `master.mapping` + swap kolom ke Katalog Tindakan DB (seperti Layanan Unit). Seed default tersedia di `Tindakan.spesialisDefault`.

## 5. Tarif Matrix — Tindakan/Lab/Rad × Penjamin × Jenis Ruangan ✅

Matriks 3D di-flatten jadi baris edge `(item, penjaminKode, jenisRuangan) → harga`. Baris = **federasi Katalog Tindakan + Katalog Laboratorium** (grup "Tindakan Laboratorium") **+ Katalog Radiologi** (grup "Tindakan Radiologi"), persis Layanan Unit. Tiap domain = **tabel berdiri-sendiri** (bukan polymorphic), selaras `LayananUnit` ⇄ `LayananUnitLab` ⇄ `LayananUnitRad`.

- **Tabel** `master.TarifTindakan` (FK `tindakan`) · `master.TarifLabTest` (FK `labTest`) · `master.TarifRadCatalog` (FK `radCatalog`) — semuanya uuid v7, timestamptz, `@@unique(<itemId>, penjaminKode, jenisRuangan)` → **upsert by triple**; FK Restrict; `harga` Int rupiah (TOTAL). Migrasi `20260612060000_init_master_tarif_tindakan` · `20260617140000_init_master_tarif_lab_test` · `20260617170000_init_master_tarif_rad_catalog`.
- **Komponen tarif (PMK 85/2015)** — 3 kolom **nullable** Int per tabel: `jasaSarana` (alat/BHP/sarana RS) · `jasaMedis` (porsi dokter, remunerasi) · `jasaParamedis` (porsi perawat, remunerasi). Migrasi `20260618120000_tarif_komponen_jasa`. **Aturan** (`resolveKomponen`, dipakai 3 service): komponen diisi → `harga = jasaSarana+jasaMedis+jasaParamedis` (single source, anti-drift); komponen absen → **mode total-only** (harga manual, komponen di-null-kan). **Administrasi TIDAK** di sini — charge level-kunjungan terpisah (follow-up). BHP belum dipisah (di dalam Jasa Sarana).
- **Endpoint** (gate **`master.tarif`**): `GET /master/tarif-tindakan` · `GET /master/tarif-lab-test` · `GET /master/tarif-rad-catalog` (filter+cursor) · `POST` (upsert by triple, action `update`) · `DELETE /:id` (clear → "belum diisi"). Endpoint persist dipilih per **`kind` baris** (tindakan vs lab vs rad).
- **Lapisan** schemas/DAL (`upsert`/keyset list)/Service (`list` actor-less · `upsert` guard item · `remove`) + client `lib/api/master/tarifTindakan.ts` · `tarifLabTest.ts` · `tarifRadCatalog.ts` (`listAllTarif*`/`upsert*`/`delete*`).
- **FE** [tarif/](../src/components/master/mapping/tarif/) — **baris federasi** Tindakan (per kategori) + Lab (grup Lab) + Rad (grup Rad) via `rowsFromTindakan`/`rowsFromLab`/`rowsFromRad` ([barisTarif](../src/components/master/mapping/tarif/barisTarif.ts)); `TarifMap` di-key by **rowId** (tindakanId/labTestId/radCatalogId), edge 3 endpoint dinormalisasi `TarifEdgeLike` (SSR-hybrid). **kolom = tier "Jenis Ruangan"** DI-DERIVE dari master Ruangan tree (`tiersFromTree`, key `locationType[:kelas]`) — BUKAN Location fisik (tarif per kelas, bukan per bed). **Grup kategori collapsible** (chevron header, default **terbuka**) di matrix. Penjamin = sheet selector (daftar **khusus Tarif** `TARIF_PENJAMIN`, BUKAN `PENJAMIN_MOCK` global): **Umum** aktif (= Tarif PERDA, berlaku semua jaminan) · **BPJS** tab nonaktif/disabled (KRIS ditunda) · jaminan lain dihapus. `penjaminKode` tetap string stabil. Sel = harga, edit inline → upsert/delete optimistik + reconcile (dispatch per kind). **KRIS-aware**: `validTiersForPenjamin` collapse tier inap berkelas → 1 tier `RAWAT_INAP:KRIS` untuk BPJS; Umum/Asuransi tetap VIP/Kelas (Perpres 59/2024). **Flat-rate per baris**: tombol `=` per baris (popover input 1 harga) → samakan ke SEMUA tier sheet aktif (item ber-harga seragam lintas ruangan, mis. pasang infus/EKG/tes lab/foto rontgen) — batched upsert, mode total-only. **Editor sel = popover 2-mode**: **Total saja** (1 input) atau **Rinci komponen** (Sarana/Medis/Paramedis, total = auto-sum read-only); ikon Layers menandai sel terinci. **Bulk-adjust %** menskalakan tiap komponen proporsional (harga = jumlah) bila sel terinci, else skala total.
- **Keputusan model**: derive tier dari tree · KRIS+klasik per penjamin · penjamin = kode string (master Penjamin backend menyusul Tier 3 — `penjaminKode` belum FK) · **Tarif Lab/Rad = tabel paralel `TarifLabTest`/`TarifRadCatalog`** (2026-06-17, bukan polymorphic — selaras LayananUnitLab/LayananUnitRad; tes lab & pemeriksaan rad dibilling per tier seperti tindakan, umumnya flat-rate).

### 5b. Tarif Ruang Rawat (Kelas × Penjamin) ✅ — 2026-07-19
- **Tabel** `master.TarifKamar` (uuid v7, timestamptz, `@@unique(kelas, penjaminKode)` → **upsert by pair**; `harga` Int/hari + komponen PMK 85 nullable; migrasi `20260719120000`). `kelas` = string selaras enum RIKelas (VIP/Kelas_1/…/Isolasi), **bukan FK** (tier tarif). Menggantikan konstanta hardcode `AKOMODASI_RATE` di `billingProjectionService` (gap #5). **Seed 7 kelas (UMUM)** dari nilai `AKOMODASI_RATE` via [seed-tarif-kamar-admin.mjs](../prisma/scripts/seed-tarif-kamar-admin.mjs).
- **Lapisan** schemas/DAL/Service (`list` actor-less · `upsert` by pair · `remove`) + client `lib/api/master/tarifKamar.ts`. Route `/master/tarif-kamar` (+`/:id`), gate `master.tarif`.

### 5c. Tarif Administrasi (Unit × Penjamin) ✅ — 2026-07-19
- **Tabel** `master.TarifAdministrasi` (uuid v7, `@@unique(unit, penjaminKode)` → upsert by pair; `harga` Int/kunjungan + komponen nullable; migrasi `20260719120000`). `unit` = string selaras `kunjungan.unit` (IGD/RawatInap/RawatJalan). Biaya administrasi level-kunjungan (gap #1). **Seed 3 unit (UMUM)** default (RJ 25k · IGD 50k · RI 100k).
- **Lapisan** paralel TarifKamar; client `lib/api/master/tarifAdministrasi.ts`; route `/master/tarif-administrasi` (+`/:id`), gate `master.tarif`.

### FE Tarif bersama (5/5b/5c)
- Pane Tarif kini **wadah 3 sub-tab segmented** [TarifHubPane](../src/components/master/mapping/tarif/TarifHubPane.tsx) (pola Ketersediaan Farmasi): **Matriks Layanan** (TarifPane eksisting, SSR) · **Ruang Rawat** · **Administrasi**. Dua sub-tab baru = [TarifSimplePane](../src/components/master/mapping/tarif/simpleTarif/TarifSimplePane.tsx) generik config-driven (penjamin=tab `TARIF_PENJAMIN`, hanya UMUM aktif; baris kelas/unit; editor inline **Total / Rinci komponen**; auto-save optimistik upsert-by-pair/delete; client-fetch on mount).
- **Metadata SK opsional (2026-07-19)** — kolom additif `noSk String?` + `tglSk Date?` di kedua tabel (migrasi `20260719130000`); editor form punya **Nomor SK** (teks) + **Tanggal SK** (`DatePicker`), keduanya opsional; bila terisi → **badge** indigo `SK <no> · <tgl>` di bawah label kelas/unit. Zod `noSk`/`tglSk` (YYYY-MM-DD) → Service simpan Date **UTC-midnight** (baca balik `toISOString().slice(0,10)`, aman timezone).
- **Proyeksi WIRED ✅ (2026-07-19)** — `billingProjectionService` kini baca kedua master: **akomodasi** = `resolveKamarRate` (kelas×penjamin/hari, fallback `(kelas,UMUM)`→konstanta `AKOMODASI_RATE`→0) · **administrasi** = charge/kunjungan `resolveAdminFee` (unit×penjamin) dgn kategori BARU `Administrasi` (`BillingKategori`+`KategoriCharge` invoiceShared+`TotalTagihanWidget`). `penjaminTipe`→`penjaminKode` (BPJS else UMUM). Tarif ter-edit di UI ini **langsung memengaruhi tagihan** (proyeksi read-only, tanpa snapshot). Detail → [.claude/DONE.md](../.claude/DONE.md) / [TECH_DEBT](../TECH_DEBT.md).
- **Sisa**: master **Penjamin** masih mock (kode stabil dipakai) · bulk-adjust = loop upsert (belum endpoint bulk) · federasi billable Tindakan+Lab+Rad → chargemaster (TODO-CHARGEMASTER CM2/CM5).

## 6. Ketersediaan Farmasi — Obat & BMHP ⇄ Ruangan (Location) ✅

Obat dan BMHP mana yang disiapkan di tiap depo dan gudang farmasi. Dua tabel terpisah, satu endpoint, satu layar dengan tab **Obat** dan **BMHP** (`?katalog=bmhp`). Berlaku untuk semua penjamin.

- **Tabel** `master.FormulariumObat` (Obat⇄Location, migrasi `20260613170000_formularium_to_unit`) · `master.FormulariumBmhp` (BMHP⇄Location, migrasi `20260619170000_formularium_bmhp`). Keduanya unik per pasangan dan dihapus langsung saat dilepas.
- **Endpoint** (izin **`master.mapping`** baca/ubah, sejak 2026-12-29):
  - `GET /master/ketersediaan-farmasi` — depo dan gudang aktif, dan semua obat serta BMHP aktif beserta lokasinya, dalam satu jawaban.
  - `PATCH /master/ketersediaan-farmasi` — bentuknya sama dengan `PATCH /master/layanan-unit` (§2).
  - Menggantikan `/master/formularium`, `/master/formularium-bmhp`, dan `/:id` keduanya, yang sudah dihapus.
- **Aturan**: hanya lokasi `Farmasi` dan `Gudang_Farmasi`, dan hanya obat atau BMHP yang aktif. Endpoint lama menerima lokasi jenis apa pun.
- **Lapisan** sama dengan Layanan Unit (§2), lewat `matriksFarmasiService`. `formulariumService` dan `formulariumBmhpService` hanya melayani `obat-tersedia` dan `bmhp-tersedia`.
- **FE** [KetersediaanFarmasiPane](../src/components/master/mapping/farmasi/KetersediaanFarmasiPane.tsx) di atas [matriks/](../src/components/master/mapping/matriks/). Tiap baris menampilkan penanda dari katalognya ([tanda.ts](../src/lib/master/matriks/tanda.ts)): HAM, narkotika, psikotropika, LASA, suhu dingin, dan luar formularium untuk obat; implan dan steril untuk BMHP. Penandanya ikut dicari.

### 6a. Obat (Formularium) ✅

Obat tanpa lokasi tidak muncul saat dokter menulis resep (`obat-tersedia`). Celah: obat yang hanya ada di gudang ikut ditawarkan (MG-26 di [GAP-MASTER](GAP-MASTER.md)).

### 6b. BMHP (Daftar Standar Depo) ✅ — 2026-06-19

BMHP tanpa lokasi tidak muncul di form order BMHP (`bmhp-tersedia`). Bukan formularium klinis, hanya daftar standar depo; nama tabelnya mengikuti tabel obat.

- **Selesai** Obat 2026-06-13 · BMHP 2026-06-19 · satu endpoint dan redesign shadcn 2026-12-29.

## 7. ~~Distribusi Obat~~ ❌ Dihapus

Sub-pane **dihapus** (2026-06-19) → digantikan modul **`/ehis-inventory`** (menu Distribusi). Mock lama (`distribusi/*`, `depoMock.ts`) sudah dihapus dari repo.

## 8. Penjamin × Ruangan 📋

Masih **FE mock** (`*Shared.ts`, skema 1:1 target → swap import saat backend siap):

| Pane | Mock file | Target edge | Catatan backend |
|------|-----------|-------------|-----------------|
| **Penjamin × Ruangan** | [penjamin-ruangan/PenjaminRuanganPane.tsx](../src/components/master/mapping/penjamin-ruangan/PenjaminRuanganPane.tsx) | Kode SMF/Ruangan BPJS ⇄ Ruangan RS | Untuk SEP/V-Claim (BPJS). Tergantung reference BPJS (sync cron) + master Ruangan (✅). |

---

## 🩺 Konsumen klinis (cross-modul)

Mapping di hub ini = **sumber kebenaran**; modul lain **mengonsumsi** (read-only), bukan menulis.

- **`GET /master/tindakan-tersedia`** (2026-06-12) — katalog tindakan ter-assign untuk tab **Tindakan IGD** (& RI/RJ nanti). Join `LayananUnit → Tindakan`, distinct + `ruanganKodes[]`, opsional `?ruanganKode=`. **+ HARGA** dari Tarif Matrix via `?kunjunganId=` (`harga: number|null`): server menentukan kelas dan penjaminnya lewat [kunciTarif](../src/lib/services/tarif/kunciTarif.ts), tanpa `kunjunganId` memakai `UMUM`+`IGD`. Harga ini hanya perkiraan; harga yang tercatat dicari lagi saat order dibuat ([katalogOrderService](../src/lib/services/tarif/katalogOrderService.ts), 2026-12-26). Berlaku juga untuk `lab-test-tersedia` dan `rad-catalog-tersedia`. Gate **`clinical.tindakan:read`** (Dokter/Perawat), `scopeKunjungan:false`. **Lab & Rad tidak termuat** (Lab = `LayananUnitLab`; Rad bukan entri LayananUnit → menu Order tersendiri). FE: [TindakanTab](../src/components/igd/tabs/TindakanTab.tsx) (harga per baris + subtotal live + hero **Estimasi Biaya** animasi) via [lib/api/master/tindakanTersedia.ts](../src/lib/api/master/tindakanTersedia.ts).
- **Persist recording ✅ (2026-06-12)** — domain rekam medis `medicalrecord.TindakanMedis` (per-kunjungan, snapshot nama/kode/kategori/harga + jumlah + pelaksana, soft-delete) + endpoint `GET/POST /kunjungan/:id/tindakan` (+`/:itemId` PATCH/DELETE), gate **`clinical.tindakan`** (Admin/Dokter/Perawat full CRUD). [TindakanTab](../src/components/igd/tabs/TindakanTab.tsx) persist saat `kunjunganId` UUID (pola `isPersisted` DiagnosaTab); pasien IGD mock = tetap lokal sampai detail page di-wire DB. Lihat [.claude/DONE.md].
- **`GET /master/obat-tersedia`** (2026-06-13) — katalog obat **ter-formularium** untuk tab **Rekonsiliasi** (IGD/RI; calon: Resep). Join `FormulariumObat → Obat` (hanya obat AKTIF & non-deleted), distinct + `ruanganKodes[]`, opsional `?ruanganKode=`. Gate **`clinical.resep:read`** (Dokter/Perawat), `scopeKunjungan:false`. FE: [RekonsiliasTab](../src/components/shared/medical-records/RekonsiliasTab.tsx) fetch on-mount → map ke `ObatCatalog` → `ObatSearch` (prop `catalog` + `showStock=false`; default mock tetap utk Resep) via [lib/api/master/obatTersedia.ts](../src/lib/api/master/obatTersedia.ts). Form Rekonsiliasi juga: **Tanggal & Waktu** pakai `DateTimePicker` global · **Petugas** = chip read-only dari user login (`session.namaTampil`).
- **Belum di-wire**: scoping per-ruangan pasien (endpoint `tindakan-tersedia`/`obat-tersedia` sudah forward-ready `?ruanganKode=`; FE belum kirim karena ruangan pasien IGD masih mock).
- **Calon konsumen lain**: Billing (tarif dari chargemaster) · Kewenangan (validasi DPJP boleh tindakan) · E-Klaim.

---

## ✅ Definition of Done (per edge baru)

1. Schema Prisma join (uuid v7, timestamptz, hard-delete, `@@unique`, FK Restrict, back-relation 2 sisi) + migrasi additive (`migrate deploy`, **bukan** `migrate dev` — drift, lihat memori `project_migration_drift_pattern`).
2. Lapisan: Zod schema (`Grant*Input`/`*Query`/`*EdgeDTO`) · DAL (`create`/`findByPair`/`list` keyset/`deleteById`/guards) · Service (`list` actor-less · `grant` idempoten · `revoke`).
3. Route `GET/POST` + `DELETE /:id` (gate `master.mapping` atau granular) + client `lib/api/...`.
4. SSR-hybrid di [mapping/page.tsx](../src/app/ehis-master/mapping/page.tsx) (`Promise.allSettled`) → [MappingHubPage](../src/components/master/mapping/MappingHubPage.tsx) → Pane (`initial*` props + fallback fetch).
5. `tsc --noEmit` + `eslint` clean. DB smoke (insert + unique-block + FK).
