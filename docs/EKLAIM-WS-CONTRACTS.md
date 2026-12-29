# E-Klaim Web Service — Kontrak Integrasi EHIS

> **Status:** draf analisis (2026-12-03). Belum ada kode. Dokumen ini adalah kontrak teknis antara EHIS dan
> Web Service E-Klaim Kemenkes **versi 5.10.x** (manual 5.10.7, changelog terakhir 20260403).
> **Pasangan dokumen:** [PRD-EKLAIM-INTEGRASI.md](PRD-EKLAIM-INTEGRASI.md) (kebutuhan `EKL-FR-*`) ·
> [EKLAIM-GAP.md](EKLAIM-GAP.md) (gap `EG-*`) · [EKLAIM-WS-RULES.md](EKLAIM-WS-RULES.md) (aturan `EKL-R*`).
>
> **ID di dokumen ini:** `C-T*` transport · `C-M*` method · `C-D*` pemetaan data · `C-E*` galat ·
> `C-A*` API internal EHIS · `C-S*` skema DB · `C-SM` mesin status.
>
> **Penanda `[verifikasi]`** = rincian yang belum dipastikan dari contoh respons resmi. Wajib dicocokkan dengan
> instance E-Klaim uji sebelum kode ditulis (lihat [PRD Q-E1](PRD-EKLAIM-INTEGRASI.md#15-pertanyaan-terbuka)).
> **Penanda `[teruji dev 2026-12-04]`** = sudah dicocokkan dengan instance E-Klaim uji lewat `npm run eklaim:uji-kontrak`
> ([C-T8](#c-t8--uji-kontrak-terhadap-instance-dev)); respons mentah tersamarkan bisa disimpan ulang dengan `--simpan`.

---

## 1. Transport & kriptografi

### C-T1 — Titik akhir

| Hal | Nilai |
|---|---|
| Letak server | Aplikasi E-Klaim **terpasang di jaringan RS** (Windows, folder `C:\E-Klaim`). Bukan layanan internet Kemenkes. |
| URL | `http://<server-eklaim>/E-Klaim/ws.php` |
| Metode | `POST`, `Content-Type: application/x-www-form-urlencoded`, body = **string terenkripsi** (bukan form field) |
| Mode debug | `?mode=debug` hanya bila `enable_debug=1` di `C:\E-Klaim\server.ini`. Body dan respons tidak dienkripsi. **Dilarang di produksi** ([EKL-R7](EKLAIM-WS-RULES.md)) |
| Siapa memanggil | Hanya server EHIS (Node long-running) lewat konektor `server-only`. Browser tidak pernah memanggil E-Klaim |
| Jalur ke Kemenkes/BPJS | E-Klaim sendiri yang meneruskan klaim ke pusat data Kemenkes dan BPJS saat `send_claim*`. EHIS tidak memanggil BPJS untuk pengiriman klaim |

Konsekuensi: lalu lintas EHIS → E-Klaim berjalan di LAN dengan HTTP biasa. Kerahasiaan dijamin enkripsi payload
(C-T2), bukan TLS. Server E-Klaim ditempatkan di segmen jaringan terbatas ([EKL-R8](EKLAIM-WS-RULES.md)).

### C-T2 — Enkripsi request

| Langkah | Spesifikasi |
|---|---|
| Kunci | 64 karakter hex dari E-Klaim **Setup → Integrasi → SIMRS**. Diubah ke 32 byte biner (AES-256). Disarankan diganti berkala (bulanan) |
| Plaintext | JSON UTF-8 `{ "metadata": {...}, "data": {...} }` |
| IV | 16 byte acak per request (CSPRNG) |
| Cipher | AES-256-CBC, padding PKCS#7, keluaran biner mentah |
| Signature | HMAC-SHA256(ciphertext, kunci), **ambil 10 byte pertama** |
| Susunan | `signature(10) ‖ IV(16) ‖ ciphertext` |
| Enkode | Base64, dipotong per 76 karakter dengan `\r\n` (setara `chunk_split` PHP) |

Implementasi Node memakai `crypto` bawaan (`createCipheriv`, `createHmac`). Tidak perlu pustaka pihak ketiga.
Manual menyediakan contoh PHP (`inacbg_encrypt`/`inacbg_decrypt`) dan VB.NET sebagai acuan uji pulang-pergi.

### C-T3 — Dekripsi & verifikasi respons

1. Respons dibungkus `----BEGIN ENCRYPTED DATA----` … `----END ENCRYPTED DATA----`. Ambil isi di antaranya.
2. Base64 decode → `signature = [0..10)`, `IV = [10..26)`, `ciphertext = [26..)`.
3. Hitung ulang HMAC-SHA256(ciphertext, kunci)[0..10) dan **bandingkan dengan waktu konstan**
   (`timingSafeEqual`). Tidak cocok → galat `SIGNATURE_NOT_MATCH` (jangan coba dekripsi).
4. AES-256-CBC decrypt → JSON.parse → validasi skema Zod per method.
5. Respons dari E-Klaim yang menolak kunci kita: `E2031` (kunci tidak cocok). Ini galat konfigurasi, bukan
   jaringan ([C-E1](#c-e1--klasifikasi-kode-galat)).

### C-T4 — Amplop request & respons

```text
Request  : { metadata: { method, [stage], [grouper], [nomor_sep], [nomor_rm] }, data: { ... } }
Respons  : { metadata: { code, message, [error_no] }, response?: {...}, response_idrg?: {...},
             response_inacbg?: {...}, data?: {...}, duplicate?: [...] }
```

- `metadata.code = 200` → sukses. Selain itu → galat bisnis dengan `error_no` (`E20xx`). **[teruji dev 2026-12-04]**
  `code` dikirim sebagai **angka**; sebagian method menggemakan `metadata.method`.
- Galat bisnis = jalur normal: dipetakan ke `Result` bertipe, **tidak di-retry** (C-E1).
- Beberapa method memakai kunci di `metadata` selain `method` (mis. `stage`, `grouper`, `nomor_sep` pada
  `set_claim_data`, `nomor_rm` pada `update_patient`). Lokasi persis per method mengikuti tabel C-M dan
  dipusatkan di `META_KUNCI` ([methods.ts](../src/lib/eklaim/server/methods.ts)); klien menolak panggilan yang
  metadata wajibnya kosong **sebelum** menyentuh jaringan (galat `KONTRAK`).
- **[teruji dev 2026-12-04]** `idrg_diagnosa_set` & `idrg_procedure_set` WAJIB `metadata.nomor_sep` — `nomor_sep`
  di `data` diabaikan dan E-Klaim menjawab `E2030` "Parameter tidak lengkap, nomor_sep kosong". Untuk method INA-CBG
  (`idrg_to_inacbg_import`, `inacbg_*_set`, `inacbg_grouper_final`/`reedit`, `grouper` INA-CBG) letaknya belum
  teruji, jadi EHIS mengirim `nomor_sep` di `data` **dan** `metadata` (langkah 3). **[teruji dev 2026-12-05]** dengan
  `nomor_sep` di keduanya semua method INA-CBG diterima (C-T8 fase H 40/40). Letak yang benar-benar wajib tidak
  dipisahkan — EHIS tetap mengirim keduanya, jadi tidak dimasukkan ke `META_KUNCI`.

### C-T5 — Notasi kode diagnosa & prosedur

| Notasi | Arti | Contoh |
|---|---|---|
| `#` | Pemisah kode. Urutan pertama diagnosa = **diagnosa utama** | `S71.0#A00.1` |
| `+N` | Kode prosedur dilakukan N kali | `88.38+2` |
| Kode berulang | Prosedur sama tetapi **setting operasi berbeda** (mis. operasi kedua di hari lain) | `86.22+2#86.22` |
| `#` saja | Hapus semua kode | `#` |
| `""` (kosong) | Tidak ada perubahan | |

Turunan untuk EHIS: baris koding harus bisa menyimpan **jumlah** dan **kelompok setting**, serta kode yang sama
lebih dari sekali. Tabel prosedur klinis saat ini justru unik per kode per kunjungan ([EG-06](EKLAIM-GAP.md)).

### C-T6 — Tanggal & zona waktu

- Format E-Klaim: `YYYY-MM-DD HH:mm:ss` **jam dinding RS** (tanpa offset). `tgl_lahir` memakai pola yang sama.
- Kolom EHIS `timestamptz` adalah instan. Konversi **wajib** lewat `rsParts`
  ([lib/time/rsTime.ts](../src/lib/time/rsTime.ts), env `RS_TIMEZONE`). Dilarang `toISOString().slice(...)`
  atau `getUTC*` (aturan Waktu di [CLAUDE.md](../CLAUDE.md)).
- Arah balik (respons E-Klaim → EHIS) diparsing dengan `parseClientDateTime`.
- **[teruji dev 2026-12-04]** `get_claim_data` mengembalikan tanggal `dd/mm/yyyy` **tanpa jam** (`tgl_masuk`,
  `tgl_pulang`, `tgl_lahir`) — bukan format request. Pembanding/sinkron wajib menormalkan kedua bentuk; jam
  masuk/pulang tidak bisa dibaca balik dari E-Klaim.

### C-T7 — Konfigurasi

| Kunci | Isi | Catatan |
|---|---|---|
| `EKLAIM_MODE` | `mock` \| `dev` \| `prod` | `mock` = respons tiruan berbentuk sama, tanpa jaringan (CI & kerja harian) · `dev` = instance E-Klaim uji |
| `EKLAIM_BASE_URL` | URL `ws.php` | Per instance |
| Kunci enkripsi | 64 hex | Disimpan terenkripsi di DB (singleton konfigurasi, C-S08), **tulis-saja** dari UI admin. Tidak pernah dikirim ke browser. Env hanya untuk bootstrap |
| `EKLAIM_TIMEOUT_MS` | default 15000 | Grouping bisa beberapa detik |
| Kode tarif default | `AP` `AS` `BP` `BS` `CP` `CS` `DP` `DS` (kelas A–D × **P**emerintah/**S**wasta) · `RSCM` `RSJP` `RSD` `RSAB` (RS rujukan nasional) | Juga bisa diatur di aplikasi E-Klaim; dikirim per klaim (C-D02). Daftar di [kodeTarif.ts](../src/lib/eklaim/kodeTarif.ts) — hanya `DP` teruji dev ("TARIF RS KELAS D PEMERINTAH"), sisanya **[verifikasi]** terhadap pilihan Setup E-Klaim RS. Kode keliru TIDAK ditolak E-Klaim (semua tarif ikut keliru) |
| Tanggal wajib "No RME, No Claim" | bulan layanan | Default `2027-06` (gerbang kepatuhan, PRD EKL-FR-F*) |

Nama env yang dibaca [config.ts](../src/lib/eklaim/server/config.ts) (server-only; nilai konfigurasi DB C-S08
menimpa env kecuali mode):

| Env | Isi |
|---|---|
| `EKLAIM_MODE` | `mock` (bawaan) · `dev` (instance E-Klaim uji) · `prod`. Mode SELALU dari env — UI tidak bisa menaikkan instance dev jadi prod |
| `EKLAIM_BASE_URL` | `http://<server-eklaim>/E-Klaim/ws.php` (prod: HTTPS atau alamat LAN RS) |
| `EKLAIM_KEY` | 64 hex — bootstrap; sesudah disimpan lewat `PATCH /eklaim/konfigurasi` yang dipakai nilai DB |
| `EKLAIM_TIMEOUT_MS` | bawaan 15000 |
| `EKLAIM_KODE_TARIF` | kode tarif RS bawaan |
| `EKLAIM_BULAN_WAJIB_RME` | `YYYY-MM`, bawaan `2027-06` |
| `EKLAIM_DEBUG` | `true` = `?mode=debug` (tanpa enkripsi) — hanya mode `dev` |
| `NEXT_PUBLIC_EKLAIM_SUMBER` | klien browser: `server` (bawaan, lewat BFF) · `contoh` (simulasi di memori browser, tanpa DB) |

**Mode `mock`** tetap menjalankan pipeline penuh — enkripsi AES-256-CBC + HMAC, amplop, validasi Zod,
retry/sirkuit, audit DB — hanya transport-nya diganti ws.php tiruan in-process
([mock/wsTiruan.ts](../src/lib/eklaim/server/mock/wsTiruan.ts)) yang meniru aturan & kode galat E-Klaim
(E2003 duplikat, E2009 final, E2038 hapus, E2066 SITB, dst). Status tiruan disimpan di memori proses
(hilang saat server dimulai ulang — klaim yang sudah ada di DB dibuat ulang sebagai kerangka saat dipanggil).
Bentuk respons tiruan mengikuti hasil uji kontrak dev (C-T8): koding iDRG `{string, expanded[]}`, tanggal
`dd/mm/yyyy`, status tahap di `grouper.response_*`, duplikat `E2007`.
Beralih ke E-Klaim nyata = ubah `EKLAIM_MODE` + URL + kunci; tidak ada perubahan kode.

**Mode klaim.** Klaim hanya dikenal instance E-Klaim tempat ia dibuat. `eklaim.klaim.mode` (`mock`/`dev`/`prod`,
CHECK di DB, migrasi `20261204140000_eklaim_klaim_mode`) mencatat mode konektor saat `new_claim`.
`panggilTeraudit` ([koneksiService.ts](../src/lib/services/eklaim/koneksiService.ts)) menolak setiap panggilan yang
menyangkut klaim bila mode klaim ≠ mode konektor (galat konfigurasi `MODE`, tanpa jaringan, tetap diaudit).
Tipe `KonteksPanggil` mewajibkan `klaimMode` setiap kali `klaimId` diisi, jadi guard tidak bisa terlewat.
Klaim `mock` yang tersisa setelah pindah ke `dev`/`prod` boleh dihapus **di EHIS saja** pada tahap apa pun (alasan
diberi akhiran "[klaim tiruan — dihapus di EHIS saja]"), lalu dibuat ulang di instance nyata.

### C-T8 — Uji kontrak terhadap instance dev

[scripts/eklaim-uji-kontrak.mts](../scripts/eklaim-uji-kontrak.mts) menjalankan konektor ASLI proyek (resolver
`@/` → `src/` lewat `module.registerHooks`, env lewat `@next/env` seperti aplikasi, konfigurasi = env + baris
`eklaim.konfigurasi` lewat `gabungKoneksi` yang sama dengan app) terhadap `ws.php` instance uji:

```text
npm run eklaim:uji-kontrak -- --baca-saja                      # fase A: cari kode (tanpa tulis)
npm run eklaim:uji-kontrak -- --koder <username> [--simpan <folder>] [--pertahankan]
npm run eklaim:uji-kontrak -- --koder <username> --hapus <nomor_sep> [--rm <nomor_rm>]   # bersihkan sisa uji
```

| Fase | Isi |
|---|---|
| A | `search_diagnosis`, `search_diagnosis_inagrouper`, `search_procedures_inagrouper`, `search_procedures` |
| C | `new_claim` (identitas sintetis: SEP `9999R999…`, RM `UJIyymmddhhmmss`) → `set_claim_data` (RJ, 3 kategori `tarif_rs`) → `idrg_diagnosa_set` / `idrg_procedure_set` |
| D | baca balik (`idrg_*_get`, `get_claim_data`) dan bandingkan nilai per isian |
| J | `sitb_validate` `{nomor_sep, nomor_register_sitb}` → (bila valid) `get_claim_data` (catat letak kunci SITB) → `sitb_invalidate`. Tanpa `--sitb <nomor>`: nomor fiktif, galat bisnis apa pun diterima — yang diuji nama field & amplop galat (galat menyebut parameter/field = indikasi nama salah). Lewati dengan `--tanpa-sitb` |
| G | `grouper` iDRG stage 1 (→ stage 2 bila ada `topup_options`) → `idrg_grouper_final` → `get_claim_data` (status `final`) → (fase H) → `idrg_grouper_reedit` → `get_claim_data` (status `normal`, koding & hasil INA-CBG dicatat). Lewati dengan `--tanpa-grouping` |
| H | `idrg_to_inacbg_import` (E2101 diterima) → `get_claim_data` (`diagnosa`/`procedure` terisi) → `inacbg_diagnosa_set` / `inacbg_procedure_set` (kirim ulang hasil import) → `grouper` INA-CBG stage 1 (→ stage 2 bila ada `special_cmg_option`) → `inacbg_grouper_final` (CBG `X…` → harap E2063/E2016) → `get_claim_data` (status `final`) → **fase I** → `inacbg_grouper_reedit` → `get_claim_data` (status `normal`, CBG tetap). Lewati dengan `--tanpa-inacbg` |
| I | (selagi INA-CBG final) `claim_final` `{nomor_sep, coder_nik}` (CBG `X…` → E2016/E2063 dicatat bila ditolak; lalu `claim_print` klaim belum final → galat bisnis dicatat) → `get_claim_data` (`klaim_status_cd` = `final`) → `claim_print` (isi base64 = PDF, C-A17) → `reedit_claim` → `get_claim_data` (`klaim_status_cd` = `normal`). **Tidak pernah** `send_claim*` — klaim uji tidak sampai ke pusat data |
| E | `delete_claim` + `delete_patient` (selalu, di `finally`; gagal → perintah `--hapus` dicetak) |

Setiap langkah dicek dua kali: (1) skema Zod `KONTRAK`, (2) **kunci respons di luar skema** (walker `_zod.def`,
karena `.passthrough()` menerima kunci asing tanpa suara). Pengaman: menolak mode `prod`; NIK koder dibaca dari
`master.pegawai` (atau env `EKLAIM_UJI_KODER_NIK`) dan tidak pernah dicetak; berkas `--simpan` disamarkan (NIK,
kartu, nama, nomor SITB). Kode keluar: 0 lulus · 1 ada kegagalan · 2 konfigurasi.

Hasil 2026-12-04: mode `mock` 17/17; instance dev 13/17. Empat langkah yang gagal semuanya `E2006`, karena NIK koder
belum didaftarkan di E-Klaim dev (Setup → Pengguna). Temuan yang mengubah kode ada di penanda
`[teruji dev 2026-12-04]` (C-T4, C-T6, C-M01, C-M05–08, C-M24, C-M28–31, C-E1).

Fase G (langkah 2, 2026-12-04): mode `mock` 25/25. Di instance dev grouper stage 1 menjawab **`E2014` "Kode tarif
invalid"**: `set_claim_data` klaim uji tidak pernah berhasil (E2006), jadi `kode_tarif` klaim di E-Klaim masih kosong —
grouper membaca kode tarif dari data klaim yang tersimpan. Bentuk respons C-M09–C-M12 baru bisa dipastikan sesudah NIK
koder terdaftar **dan** kode tarif RS terisi di EHIS. **[teruji dev 2026-12-04, klaim nyata]** Tidak ada kode bawaan
instalasi: `set_claim_data` tanpa `kode_tarif` menyimpan `kode_tarif: ""` (`kelas_rs` tetap terisi; layar E-Klaim
menampilkan tarif kelas RS sehingga tampak terisi) dan grouper stage 1 menjawab `E2014`. EHIS kini menolak grouping
stage 1 bila kode tarif efektif kosong, sebelum memanggil E-Klaim; tiruan kini juga menjawab `E2014` untuk klaim tanpa
`kode_tarif` tersimpan (mock tanpa kode tarif: G1 `E2014`; dengan `DP`: 40/40, 2026-12-05).

Fase H (langkah 3, 2026-12-04): mode `mock` 40/40. Di instance dev fase H belum bisa jalan — ia menunggu fase G
lolos (E2006/E2014 di atas).

**Uji penuh dev 2026-12-05: 40/40** (kode tarif `DP`, NIK koder terdaftar; tiruan 40/40). Temuan yang dirapikan:
bentuk `response_idrg` (C-M09) & `response_inacbg` (C-M16 — `sub_acute`/`chronic` masuk kontrak dan tarifnya ikut
dijumlah pemeta), `nomor_sep` INA-CBG di data + metadata diterima (C-T4), dev menerima final INA-CBG untuk `X…`
(C-M18 — EHIS yang menolak), re-edit iDRG mempertahankan koding INA-CBG (C-M12), `nama_dokter` disimpan E-Klaim dalam
huruf kapital (bukan perubahan isian; EHIS tidak membandingkannya), Tarik tidak lagi menganggap koding INA-CBG sisa
re-edit iDRG sebagai hasil import (C-M12), respons import = `data{diagnosa, procedure}`
`{string, expanded[]}` (EHIS tetap membaca balik dari `get_claim_data`). Bila MySQL lain memegang port 3306, ws.php
menjawab `Connect Error (2054)` → galat transport `SERVER` (C-E1). Belum teruji: top-up iDRG & special CMG stage 2
(klaim uji tidak memunculkan opsi), CBG valid (klaim RJ sintetis → `X-0-99-X`) — uji dengan klaim nyata di web.

---

## 2. Katalog method (34)

Kolom **Pemicu EHIS** = aksi pengguna/sistem yang memanggil method. Kolom **Prasyarat** = tahap klaim minimum
(lihat [C-SM](#7-mesin-status-klaim-c-sm)). Nama method dipusatkan di satu konstanta karena changelog manual
menulis ejaan berbeda (`idrg_diagnose_set` vs halaman method `idrg_diagnosa_set`) — **[teruji dev 2026-12-04]**
ejaan kabel = `idrg_diagnosa_set`/`idrg_diagnosa_get`/`idrg_procedure_set`/`idrg_procedure_get`.

### 2.1 Pasien & klaim dasar

| ID | Method | Fungsi | Request utama | Respons utama | Pemicu EHIS | Prasyarat |
|---|---|---|---|---|---|---|
| C-M01 | `new_claim` | Buat klaim + daftarkan pasien bila belum ada | `nomor_kartu, nomor_sep, nomor_rm, nama_pasien, tgl_lahir, gender (1=L, 2=P)` | `patient_id, admission_id, hospital_admission_id`. Duplikat SEP → **[teruji dev 2026-12-04]** `E2007` "Duplikasi nomor SEP" + `duplicate[{nama_pasien, nomor_rm, tgl_masuk}]` **tanpa id** — adopsi membaca id dari `get_claim_data` dan ditolak (409) bila `nomor_rm` berbeda dari pasien EHIS. `E2003` tetap dikenali (manual) | "Buat klaim" dari worklist | SEP terbit; kunjungan selesai |
| C-M02 | `update_patient` | Perbarui identitas pasien | `metadata.nomor_rm` + data identitas | ok | Data pasien berubah setelah klaim dibuat | Klaim ada |
| C-M03 | `delete_patient` | Hapus pasien | `nomor_rm, coder_nik` | ok | Admin, jarang | Tanpa klaim aktif |
| C-M04 | `set_claim_data` | Isi/ubah data klaim. **Inkremental**: field yang tidak dikirim tidak berubah | `metadata.nomor_sep` + ±60 field (C-D02). `coder_nik` & `payor_id` wajib | ok | Otomatis sesudah C-M01; ulang saat data sumber berubah | Klaim belum final |

### 2.2 Koding & grouping iDRG

| ID | Method | Fungsi | Request | Respons | Pemicu | Prasyarat |
|---|---|---|---|---|---|---|
| C-M05 | `idrg_diagnosa_set` | Simpan diagnosa iDRG (ICD-10-IM) | **`metadata.nomor_sep`** + `data.diagnosa` (notasi C-T5) **[teruji dev 2026-12-04]** | `data:{string, expanded[]}` (lihat C-M06) — validitas per kode di `expanded[].validcode` + `metadata` per baris | Koder simpan koding | iDRG belum final |
| C-M06 | `idrg_diagnosa_get` | Baca diagnosa iDRG | `nomor_sep` | **[teruji dev 2026-12-04]** `data:{string:"A09.0#E86", expanded:[{code, display, no, validcode, multiplicity?, metadata{code,message}}]}` — `string` = notasi C-T5 apa adanya | Tarik ulang/sinkron | Klaim ada |
| C-M07 | `idrg_procedure_set` | Simpan prosedur iDRG (ICD-9-CM-IM) | **`metadata.nomor_sep`** + `data.procedure` **[teruji dev 2026-12-04]** | idem C-M06 | Koder simpan koding | iDRG belum final |
| C-M08 | `idrg_procedure_get` | Baca prosedur iDRG | `nomor_sep` | idem C-M06; `+N` disimpan apa adanya (`87.44+2`), `expanded[].multiplicity` = N **[teruji dev 2026-12-04]** | Sinkron | Klaim ada |
| C-M09 | `grouper` stage 1, `grouper=idrg` | Grouping iDRG | `metadata{method:"grouper", stage:"1", grouper:"idrg"}`, `data{nomor_sep}`. **[teruji dev 2026-12-04]** klaim tanpa `kode_tarif` tersimpan → `E2014` | `response_idrg` **[teruji dev 2026-12-05]** (angka berupa string, `topup`/`topup_options` ABSEN bila tak ada top-up): `mdc_number, mdc_description, drg_code, drg_description, cost_weight, sub_acute_weight, chronic_weight, nbr, total_cost_weight, total_tarif, topup[], topup_options[], status_cd, script_version, logic_version` | Tombol "Grouping" | Data klaim pernah tersimpan (`set_claim_data`) + diagnosa utama ada |
| C-M10 | `grouper` stage 2, `grouper=idrg` | Pilih top-up iDRG | `data{nomor_sep, topup_codes}` — kode dari `topup_options`, gabung `#`; `#` saja = tolak semua | idem C-M09 | Hanya bila stage 1 memuat `topup_options` | Stage 1 sukses |
| C-M11 | `idrg_grouper_final` | Kunci hasil iDRG | `nomor_sep` | ok | Koder "Final iDRG" | Hasil valid (MDC/DRG tidak diawali `36`) |
| C-M12 | `idrg_grouper_reedit` | Buka kunci iDRG | `nomor_sep` | ok — `status_cd` kembali `normal` **[teruji dev 2026-12-05]**; koding INA-CBG hasil import TETAP tersimpan, hasil CBG dikosongkan (`cbg` `"-"`) — EHIS menggugurkan tahap INA-CBG dan import ulang menimpa koding. Karena itu `diagnosa`/`procedure` terisi BUKAN bukti import sesudah final iDRG terakhir: Tarik (C-A16) menahan tahap di IdrgFinal bila EHIS belum mencatat import | Revisi koding | iDRG final, klaim belum final |

### 2.3 Koding & grouping INA-CBG (dasar tarif saat ini)

| ID | Method | Fungsi | Request | Respons | Pemicu | Prasyarat |
|---|---|---|---|---|---|---|
| C-M13 | `idrg_to_inacbg_import` | Salin koding iDRG ke INA-CBG | `nomor_sep` | ok; kode IM yang tak berlaku ditandai (`E2101` "IM tidak berlaku") — E2101 di sini = import **tetap terjadi**. EHIS membaca hasil import dari `get_claim_data` `diagnosa`/`procedure` (teruji dev: kode INA-CBG, `""` sebelum import), bukan dari respons import | Koder "Import ke INA-CBG" (C-A09) | iDRG final |
| C-M14 | `inacbg_diagnosa_set` | Simpan diagnosa INA-CBG (ICD-10 2010) | `nomor_sep, diagnosa` | ok. Kode IM sisa import boleh tetap tersimpan (perbaikan bertahap); kode **baru** harus dikenal referensi INA-CBG (C-M30) | Koder perbaiki kode | INA-CBG belum final |
| C-M15 | `inacbg_procedure_set` | Simpan prosedur INA-CBG (ICD-9-CM) | `nomor_sep, procedure` | ok (aturan sama C-M14, referensi C-M31) | Koder perbaiki kode | idem |
| C-M16 | `grouper` stage 1, `grouper=inacbg` | Grouping INA-CBG | `metadata{stage:"1", grouper:"inacbg"}`, `data{nomor_sep}` | `response_inacbg` — **hasil berhasil [teruji dev 2026-12-08, 5.10.9]**: `cbg{code, description}` TANPA tarif; tarif di tingkat atas `tariff` (dibayar) + `base_tariff` (dasar CBG), keduanya string; `sub_acute`/`chronic` absen; `special_cmg[]` = pilihan saja (`[]` bila tak ada); `special_cmg_option[]`, `kelas`, `inacbg_version`, `status_cd`. EHIS memakai `tariff` apa adanya (tidak ditambah komponen; EG-34). **Hasil `X…` [teruji dev 2026-12-05, 5.10.8]**: tanpa tarif, `sub_acute`/`chronic` `{code, description, tariff}` ada, `special_cmg[]` = 4 slot bertipe (Procedure/Prosthesis/Investigation/Drug) berkode kosong; klaim RJ sintetis → `X-0-99-X` "FAILED: EMPTY RESULT", lisensi grouper habis → `X-0-97-X` "FAILED: LICENSE EXPIRED". Cadangan bentuk lama `cbg.tariff` + komponen tetap diterima. **[verifikasi dev]** `tariff` memuat special CMG stage 2 | Tombol "Grouping INA-CBG" | Koding INA-CBG ada |
| C-M17 | `grouper` stage 2, `grouper=inacbg` | Pilih special CMG | `data{nomor_sep, special_cmg}` (gabung `#`; tolak semua = `#`) | idem C-M16 | Hanya bila ada `special_cmg_option`; final menunggu keputusan ini | Stage 1 sukses |
| C-M18 | `inacbg_grouper_final` | Kunci hasil INA-CBG | `nomor_sep` | ok — **[teruji dev 2026-12-05] dev MENERIMA final untuk CBG `X…`**, jadi penolakan sepenuhnya di EHIS (C-A11) | Koder "Final INA-CBG" | CBG valid (tidak diawali `X`) |
| C-M19 | `inacbg_grouper_reedit` | Buka kunci INA-CBG | `nomor_sep` | ok — hasil grouping tetap, `status_cd` kembali `normal` **[teruji dev 2026-12-05]**; tahap EHIS kembali InacbgGrouped | Revisi | INA-CBG final, klaim belum final |

Catatan: `inacbg_diagnosa_get`/`inacbg_procedure_get` tercantum di changelog 20251023 tetapi tidak di daftar
katalog 34 judul. **[verifikasi]** keberadaannya; bila ada, dipakai untuk sinkron (C-M06/C-M08 setara).

### 2.4 Finalisasi, pengiriman, status

| ID | Method | Fungsi | Request | Respons | Pemicu | Prasyarat |
|---|---|---|---|---|---|---|
| C-M20 | `claim_final` | Finalkan klaim | `nomor_sep, coder_nik` | ok. `E2063` bila hasil grouper tidak valid · **[teruji dev 2026-12-05]** CBG `X…` → `E2016` "CBG Code invalid. Tidak bisa final" | Verifikator internal "Final klaim" | iDRG & INA-CBG final; gerbang kepatuhan lolos |
| C-M21 | `reedit_claim` | Buka final klaim | `nomor_sep` | ok. `E2039` bila sudah terkirim | Revisi sebelum kirim | Klaim final, belum terkirim |
| C-M22 | `send_claim` | Kirim kolektif per rentang | `start_dt, stop_dt, jenis_rawat (1 RI, 2 RJ, 3 semua), date_type (1 tgl pulang, 2 tgl grouping)` | daftar per SEP dengan status kirim ke pusat data Kemenkes & BPJS **[verifikasi nama field `kemkes_dc_status`/`bpjs_dc_status`]** | Kirim massal bulanan | Klaim final |
| C-M23 | `send_claim_individual` | Kirim 1 klaim | `nomor_sep` | idem per SEP; `E2029` = E-Klaim gagal tersambung ke pusat data (info curl disertakan) | Kirim harian per klaim (disarankan) | Klaim final |
| C-M24 | `get_claim_data` | Baca seluruh data klaim | `nomor_sep` | Data lengkap + hasil grouper + status final/kirim. Sejak 20260112 juga `alteplase`, `kantong_darah`, `apgar`, `persalinan`. **[teruji dev 2026-12-04]** tanggal `dd/mm/yyyy` (C-T6) · `jenis_rawat`/`kelas_rawat`/`gender`/`discharge_status` berupa angka · `diagnosa_inagrouper`/`procedure_inagrouper` = kode iDRG, `diagnosa`/`procedure` = kode INA-CBG · `tarif_rs` = objek per kategori · **status tahap di `grouper.response_idrg.status_cd` / `grouper.response_inacbg.status_cd`** (tidak ada `idrg_status_cd` di tingkat atas) · sebelum grouping `grouper = {response_idrg:{total_cost_weight, total_tarif, status_cd:"normal"}, response_inacbg:null, tarif_alt:null}` | Sinkron dua arah (EKL-FR-H1) | Klaim ada |
| C-M25 | `get_claim_status` | Status klaim di BPJS | `nomor_sep` | Status verifikasi BPJS **[verifikasi struktur]** | Refresh status/monitoring | Klaim terkirim; **cons-id BPJS harus diisi di setup E-Klaim** |
| C-M26 | `delete_claim` | Hapus klaim | `nomor_sep, coder_nik` | ok. `E2038` bila sudah diproses | Batalkan klaim salah buat | Belum final/terkirim |
| C-M27 | `claim_print` | Cetak klaim | `nomor_sep` | PDF base64 di `data` (EHIS juga menerima awalan data URI; isi wajib `%PDF-`) · **[teruji dev 2026-12-05]** klaim belum final → `E2018` "Klaim belum final" · isi PDF klaim final belum teruji dev (klaim uji sintetis tidak bisa final: CBG `X…`) | Unduh/cetak, berkas klaim | Klaim final |

### 2.5 Referensi, program khusus, TB

| ID | Method | Fungsi | Request | Respons | Pemicu |
|---|---|---|---|---|---|
| C-M28 | `search_diagnosis_inagrouper` | Cari ICD-10-IM (iDRG) | `keyword` | **[teruji dev 2026-12-04]** baris objek `{description, code, validcode, accpdx, code_asterisk, asterisk, im}` | Picker koding iDRG (cache, C-A19) |
| C-M29 | `search_procedures_inagrouper` | Cari ICD-9-CM-IM | `keyword` | idem C-M28 **[teruji dev 2026-12-04]** | Picker prosedur iDRG |
| C-M30 | `search_diagnosis` | Cari ICD-10 INA-CBG | `keyword` | **[teruji dev 2026-12-04]** baris tuple `[deskripsi, kode]` | Picker koding INA-CBG |
| C-M31 | `search_procedures` | Cari ICD-9-CM INA-CBG | `keyword` | idem | Picker prosedur INA-CBG |
| C-M32 | `generate_claim_number` | Nomor klaim non-SEP (COVID-19, KIPI, bayi baru lahir, co-insidense) | `payor_id` | nomor klaim | **Di luar lingkup tahap awal** |
| C-M33 | `sitb_validate` | Validasi No. Register SITB | `nomor_sep, nomor_register_sitb` **[verifikasi nama field — uji kontrak fase J]** | `response.status` (EHIS menerima `VALID`/`SUCCESS`/`OK`/kosong; lainnya = tidak valid) | Klaim ber-diagnosa TB A15–A19 (koding klaim atau diagnosa klinis) |
| C-M34 | `sitb_invalidate` | Batalkan validasi SITB | `nomor_sep` | ok | Salah input nomor |

Tanpa validasi SITB, klaim TB ditolak final (`E2066`).

---

## 3. Pemetaan data EHIS → E-Klaim

Prinsip: payload **dibangun di server dari data tersimpan** (bukan dari isian browser), satu builder per method,
pola sama dengan builder FHIR ([EKL-R5](EKLAIM-WS-RULES.md)). Sumber = kunjungan episode (C-D08).

### C-D01 — `new_claim`

| Field | Sumber EHIS | Catatan |
|---|---|---|
| `nomor_kartu` | `PasienPenjamin` BPJS (didekripsi `pii.ts`) | Fallback `bpjs.SEP.noKartu` (snapshot) |
| `nomor_sep` | `bpjs.SEP.noSep` (status Terbit) | Kunci klaim di E-Klaim |
| `nomor_rm` | `Pasien.noRm` | |
| `nama_pasien` | `Pasien.nama` | |
| `tgl_lahir` | `Pasien.tanggalLahir` | `YYYY-MM-DD 00:00:00`. Kolom **nullable** di EHIS → klaim diblokir bila kosong |
| `gender` | `Pasien.gender` | `L→1`, `P→2` |

### C-D02 — `set_claim_data`

| Field E-Klaim | Sumber EHIS | Status data | Gap |
|---|---|---|---|
| `nomor_sep`, `nomor_kartu` | SEP | Ada | |
| `tgl_masuk` | Kunjungan pertama episode (`waktuKunjungan`), jam dinding RS | Ada | C-D08 |
| `tgl_pulang` | `Disposisi.waktuKeluar` terbaru (fallback `Kunjungan.selesaiAt`) | Ada | |
| `cara_masuk` | `asalMasuk`/`caraDatang`/`caraMasuk` + rujukan → kode C-D04 | Teks bebas | [EG-11](EKLAIM-GAP.md) |
| `jenis_rawat` | `RawatInap→1`; `IGD`/`RawatJalan→2` | Ada | |
| `kelas_rawat` | RI: hak kelas (`SEP.klsRawatHak` → `Kunjungan.kelasHak`). RJ: `3` reguler, `1` poli eksekutif (`SEP.poliEksekutif`) | Ada | C-D06 |
| `adl_sub_acute`, `adl_chronic` | Skor ADL 12–60 (rawat sub-akut/kronis) | **Tidak ada** | [EG-18](EKLAIM-GAP.md) |
| `icu_indikator`, `icu_los` | Hari pada bed/ruang ICU dari `BedAllocation` + `Mutasi` | Bisa diturunkan | [EG-10](EKLAIM-GAP.md) |
| `ventilator_hour`, `ventilator{use_ind,start_dttm,stop_dttm}` | Tab Ventilator (`medicalrecord.ventilasi`), invasif saja, dipotong ke rentang episode; `use_ind` 0 + jam 0 bila tidak ada (netral, di luar hash) | ✅ 2026-12-07 — [verifikasi dev] | [EG-10](EKLAIM-GAP.md) |
| `upgrade_class_ind/_class/_los/_payor`, `add_payment_pct` | `SEP.naikKelas`, `klsRawatNaik`, `pembiayaan`; hari per kelas dari alokasi bed | Sebagian | C-D06, [EG-09](EKLAIM-GAP.md) |
| `birth_weight` | `PenilaianPediatrik.beratLahir` (gram) | String bebas | [EG-14](EKLAIM-GAP.md) |
| `sistole`, `diastole` | `Observation.tdSistolik/tdDiastolik` (aturan pilih: PRD Q-E9) | Ada | |
| `discharge_status` | `Disposisi.jenis` → C-D05 | Ada | |
| `tarif_rs{18 kategori}` | Invoice **Final** episode → C-D03 | Sebagian | [EG-08](EKLAIM-GAP.md) |
| `nama_dokter` | DPJP (`Kunjungan.dpjpId` → Dokter/Pegawai) | Ada | |
| `kode_tarif` | Konfigurasi E-Klaim (`eklaim.konfigurasi.kode_tarif`, fallback env `EKLAIM_KODE_TARIF`) — halaman `/ehis-eklaim/konfigurasi` | Ada (2026-12-06) | [EG-19](EKLAIM-GAP.md) |
| `tarif_poli_eks` | Tarif poli eksekutif dari billing | Tidak ada | [EG-19](EKLAIM-GAP.md) |
| `payor_id`, `payor_cd` | JKN → `3` / `JKN` | Konstanta | |
| `cob_cd` | `SEP.cob` + master kode COB E-Klaim (`#` = hapus) | Sebagian | [EG-09](EKLAIM-GAP.md) |
| `coder_nik` | NIK pegawai yang login (`Pegawai.nikEnc`, didekripsi di server) | Ada | [EG-07](EKLAIM-GAP.md) |
| `nomor_kartu_t`, `bayi_lahir_status_cd` | Bayi baru lahir (payor 73) | Tidak ada | Di luar lingkup awal |
| `dializer_single_use` | Hemodialisis (CBG `N-3-15-0`) | **Tidak ada** | [EG-17](EKLAIM-GAP.md) |
| `kantong_darah` | Jumlah kantong darah transfusi | **Tidak ada** | [EG-17](EKLAIM-GAP.md) |
| `alteplase_ind` | Order obat alteplase (CBG `G-4-14-*`) | Bisa diturunkan dari resep | [EG-17](EKLAIM-GAP.md) |
| `apgar{menit_1, menit_5}` | 5 komponen APGAR, nilai 0–2 | **Tidak ada** | [EG-15](EKLAIM-GAP.md) |
| `persalinan{..., delivery[]}` | Cara lahir (vaginal/SC), letak janin, kondisi, manual/forsep/vakum, spesimen SHK **[verifikasi struktur lengkap]** | **Tidak ada** | [EG-15](EKLAIM-GAP.md) |

Field program COVID-19 (pemulasaraan jenazah, `covid19_*`, `isoman_ind`, `terapi_konvalesen`, `akses_naat`) tidak
dikirim: payor JKN reguler tidak memakainya.

### C-D03 — `tarif_rs` (18 kategori) dari billing

Sumber = baris `billing.InvoiceItem` invoice **Final** (snapshot beku, Slice 2f) dari semua kunjungan episode.
Nilai = **tarif RS bruto** per kategori (sebelum diskon pasien) — konfirmasi tim keuangan (PRD Q-E5).
Pemetaan disimpan sebagai **tabel konfigurasi** (master kategori → kunci E-Klaim, dapat ditimpa per item katalog),
bukan konstanta kode.

| Kunci E-Klaim | Sumber EHIS (bawaan, dapat diubah) | Ketersediaan |
|---|---|---|
| `prosedur_non_bedah` | Tindakan kategori `Prosedur_Non_Bedah`, `Tindakan_Medis`, `Tindakan_Invasif`, `Resusitasi`, `Diagnostik`, `Obstetri`, `Pediatrik`, `Spesialistik` | Ada |
| `prosedur_bedah` | `Bedah_Minor`, `Bedah_Mayor`, `Bedah_Khusus`, `Prosedur_Bedah`; `Anestesi` (Q-E5) | Ada |
| `konsultasi` | Tindakan `Konsultasi`; `Administrasi` (Q-E5) | Ada |
| `tenaga_ahli` | Kategori billing `Jasa Dokter` (visite, jasa spesialis) | Kategori ada, sumber belum ([TODO-BILLING-BACKEND](../.docs/TODO-BILLING-BACKEND.md) G-3) |
| `keperawatan` | Tindakan `Keperawatan` | Ada |
| `penunjang` | Penunjang bedside non-Lab/Rad (EKG, spirometri, dst.) bila ditagih | Belum ditagih |
| `radiologi` | Order Radiologi | Ada |
| `laboratorium` | Order Laboratorium | Ada |
| `pelayanan_darah` | Transfusi/bank darah | **Tidak ada** |
| `rehabilitasi` | Rehabilitasi medik | **Tidak ada** kategori |
| `kamar` | Akomodasi kelas non-intensif | Ada |
| `rawat_intensif` | Akomodasi ICU/HCU (NICU/PICU bila ada) | Ada (lewat kelas) |
| `obat` | Resep non-kronis non-kemoterapi | Ada |
| `obat_kronis` | Resep obat program rujuk balik/kronis | Penanda master Obat **tidak ada** |
| `obat_kemoterapi` | Obat kemoterapi | Penanda **tidak ada** |
| `alkes` | BMHP ber-flag implan/alat | Atribut BMHP ada (`implan`, kelas risiko) |
| `bmhp` | BMHP lainnya | Ada |
| `sewa_alat` | Sewa alat (ventilator, syringe pump, dst.) | **Tidak ada** |

Validasi wajib sebelum kirim: **Σ 18 kategori = total bruto invoice episode** (selisih → blokir, tampilkan baris
tak terpetakan). Baris `untariffed` → blokir.

### C-D04 — `cara_masuk`

| Kode E-Klaim | Arti | Aturan turunan EHIS |
|---|---|---|
| `gp` | Rujukan FKTP | Rujukan masuk asal FKTP |
| `hosp-trans` | Rujukan/transfer RS lain | Rujukan asal FKRTL / transfer |
| `mp` | Rujukan spesialis | **[verifikasi arti]** |
| `outp` | Dari rawat jalan | RI asal poli |
| `inp` | Dari rawat inap | Pindah episode RI |
| `emd` | Dari IGD | RI asal IGD / kunjungan IGD |
| `born` | Lahir di RS | Bayi baru lahir |
| `nursing` | Panti/rumah perawatan | — |
| `psych` | RS jiwa | — |
| `rehab` | Fasilitas rehabilitasi | — |
| `other` | Lainnya | Default bila tak terpetakan (diberi peringatan) |

EHIS menyimpan enum kanonik `caraMasukKlaim` (kolom baru) yang diisi saat pendaftaran dan dapat dikoreksi koder.

### C-D05 — `discharge_status`

| `Disposisi.jenis` | Kode |
|---|---|
| `Pulang` | `1` atas persetujuan dokter |
| `Rujuk` | `2` dirujuk |
| `APS` | `3` atas permintaan sendiri |
| `Meninggal` | `4` meninggal |
| Lainnya (mis. kabur) | `5` lain-lain |
| `Rawat_Inap` (IGD lanjut dirawat) | Tidak dikirim terpisah: kunjungan IGD menjadi bagian episode RI (C-D08) |

### C-D06 — Kelas & naik kelas

| Situasi EHIS | `kelas_rawat` | `upgrade_class_*` |
|---|---|---|
| RI sesuai hak | Hak kelas `1/2/3` | `upgrade_class_ind=0` |
| RI **titipan** (kamar ≠ hak, karena penuh) | Hak kelas (`kelasHak`) | `0` — titipan bukan naik kelas atas permintaan |
| RI naik kelas atas permintaan (`SEP.naikKelas`) | Hak kelas | `ind=1`, `class` dari `klsRawatNaik` (`kelas_1`/`kelas_2`/`vip`), `los` = hari di kelas naik, `payor` dari `SEP.pembiayaan` (`peserta`/`pemberi_kerja`/`asuransi_tambahan`), `add_payment_pct` untuk VIP |
| Hak kelas 3 minta naik | — | Ditolak E-Klaim (`E2065`); EHIS cegah sejak SEP |
| ICU/HCU | Kelas hak tetap; hari ICU → `icu_los` | |

Validasi lokal: `upgrade_class_los ≤ LOS` (`E2062`), `icu_los ≤ LOS` (`E2013`), naik kelas maksimal 1 tingkat (`E2032`).

### C-D07 — Koding

| Lapisan | Tempat | Isi |
|---|---|---|
| Diagnosa klinis | `medicalrecord.Diagnosa` (ICD-10 WHO, SATUSEHAT) + `DiagnosaProsedur` | Ditulis DPJP/PPA. **Tidak diubah** oleh koder |
| Koding klaim | `eklaim.koding` (C-S03) | Ditulis koder: sistem `idrg`/`inacbg`, urutan, kode IM, jumlah `+N`, kelompok setting, rujukan ke baris klinis asal |

Saran awal koding iDRG = diagnosa klinis (Utama dulu) + prosedur klinis, dipetakan ke kode IM lewat pencarian
E-Klaim (C-M28/29). Kode yang tidak ada padanan IM ditandai untuk ditinjau koder.

### C-D08 — Episode klaim

1 klaim = 1 SEP. Aturan bawaan (konfirmasi PRD Q-E2):

- **RJ / IGD pulang:** episode = 1 kunjungan.
- **IGD lanjut rawat inap:** episode = kunjungan IGD asal (lewat SPRI/`Kunjungan.spriRiwayat`) + kunjungan RI.
  `tgl_masuk` = waktu tiba IGD, tarif = gabungan invoice keduanya, koding mencakup layanan IGD. SEP IGD
  (bila sempat terbit) tidak diklaim terpisah.
- Kunjungan anggota episode dicatat di `eklaim.klaim_kunjungan` (C-S02).

---

## 4. Galat

### C-E1 — Klasifikasi kode galat

Tabel lengkap `E2001`–`E2066` + `E2099` dimuat dari manual sebagai konstanta. Klasifikasi menentukan perilaku:

| Kelas | Perilaku EHIS | Kode (yang sudah dipastikan) |
|---|---|---|
| **Konfigurasi** | Tandai konektor bermasalah, beri tahu admin, hentikan antrean. Tidak retry | `E2031` kunci tidak cocok · `SIGNATURE_NOT_MATCH` · `E2014` kode tarif tidak valid |
| **Transport** | Retry terbatas dengan jeda (≤2x), lalu antrean | Timeout/koneksi ke server E-Klaim · `E2029` E-Klaim gagal tersambung ke pusat data (pengiriman diulang nanti) · `SERVER` ws.php menjawab HTTP 200 berisi teks `Connect Error (n)` = E-Klaim gagal membuka database MySQL-nya **[teruji dev 2026-12-05]** (galat 2054 saat port 3306 dipegang MySQL 8 lain) |
| **Duplikat** | **Adopsi** klaim yang ada: id dibaca dari `get_claim_data` (`duplicate[]` tidak memuat id); bila `nomor_rm` beda dari pasien EHIS → blokir 409 | `E2007` "Duplikasi nomor SEP" **[teruji dev 2026-12-04]** · `E2003` (manual) |
| **Data — perbaiki isian** | Kembalikan ke isian penyebab dengan pesan Bahasa Indonesia | `E2004` SEP tidak ditemukan · `E2005` NIK koder kosong · `E2006` NIK koder tidak terdaftar di E-Klaim · `E2012` tanggal tidak valid · `E2013` LOS ICU > LOS · `E2032` naik kelas > 1 tingkat · `E2033`/`E2051` payor tidak valid · `E2062` LOS naik kelas > LOS · `E2064` pembayar naik kelas kosong · `E2065` kelas 3 tidak boleh naik kelas |
| **Status/tahap** | Sinkron dulu (`get_claim_data`), lalu tampilkan tahap sebenarnya | `E2009` klaim sudah final · `E2011` klaim tidak bisa diubah · `E2018` klaim belum final (`claim_print`) **[teruji dev 2026-12-05]** · `E2038` tidak bisa dihapus, sudah diproses · `E2039` tidak bisa re-edit, sudah terkirim |
| **Grouping** | Tampilkan hasil + penjelasan; blokir final | `E2016` CBG tidak valid · `E2017` belum di-grouping · `E2063` final gagal, hasil grouper tidak valid · MDC/DRG `36…` (C-E2) · CBG `X…` |
| **Kepatuhan program** | Arahkan ke validasi SITB | `E2066` TB tanpa validasi SITB |
| **Koding INA-CBG** | Tandai kode IM yang harus diganti | `E2101` "IM tidak berlaku" (sesudah import) |
| **Lain** | Catat, tampilkan pesan asli | `E2099` · `E2030` parameter wajib tidak terkirim (= bug kontrak EHIS, bukan isian pengguna) **[teruji dev 2026-12-04]** |

Setiap galat dicatat di audit (C-S07) dengan `error_no`, tanpa isi payload.

**[teruji dev 2026-12-04]** E-Klaim memeriksa keberadaan SEP **sebelum** NIK koder (`delete_claim` SEP fiktif →
`E2004`, bukan `E2006`), jadi tidak bisa dipakai sebagai pra-cek NIK. `set_claim_data` yang gagal `E2006` tetap
menyimpan sebagian isian (mis. `tgl_masuk`/`tgl_pulang`) — jangan menganggap galat = tidak ada perubahan; tarik ulang
dengan `get_claim_data` sebelum mencoba lagi.

### C-E2 — Kode ungroupable iDRG & pra-cek lokal

Hasil iDRG berawalan `36` = tidak bisa di-grouping; final ditolak. EHIS menjalankan **pra-cek lokal** sebelum
memanggil grouper agar koder dapat memperbaiki lebih dulu:

| Kode | Penyebab | Pra-cek EHIS |
|---|---|---|
| `3611199` | Diagnosa tidak sesuai jenis kelamin | Atribut kelamin kode (dari hasil pencarian) vs `Pasien.gender` |
| `3611299` | Diagnosa tidak sesuai umur | Umur saat masuk |
| `36000x9` | Prosedur OR tidak terkait diagnosa | Peringatan (hanya grouper yang pasti) |
| `3635929` | Rehabilitasi tanpa kode konsultasi 89.01–89.09 | Ada kode rehab → wajib 89.0x |
| `3635129` | Rehabilitasi tanpa prosedur | Ada diagnosa rehab → wajib prosedur |
| `3612011` / `3612031` | Tanpa kode pemasangan lensa 13.70–13.72 | Ada ekstraksi katarak → wajib 13.7x |
| `3614129` / `3614229` | TB resisten obat tanpa jenis obat / jenis episode | Kode TB RO → wajib pelengkap |
| `3615029` | Tanpa angiokardiografi 88.51–88.58 | Kateterisasi jantung → wajib 88.5x |
| `3615129` | Tanpa kateterisasi 37.21–37.23 | PCI → wajib 37.2x |
| `3615229` | Pasang stent tanpa jumlah stent/pembuluh (00.45–00.48) | Stent → wajib 00.4x jumlah |
| `3615329` | Jumlah stent tanpa tindakan pasang (00.55, 39.90) | Kebalikan aturan di atas |
| `3615429` | Angioplasti tanpa jumlah pembuluh (00.40–00.43) | Angioplasti → wajib 00.40–00.43 |
| `3615529` | Tanpa 00.56/00.57 | **[verifikasi konteks]** |
| `36001x9` | Sesi radioterapi tanpa prosedur radioterapi 92.20–92.27 | Sesi RT → wajib 92.2x |
| `36002x9` | Radioterapi tanpa `Z51.0` | Prosedur RT → wajib Z51.0 |
| `36003x9` | Kemoterapi tanpa `Z51.1` | Obat kemo/prosedur kemo → wajib Z51.1 |

Aturan pra-cek disimpan sebagai data (tabel aturan), karena daftar dapat bertambah di rilis E-Klaim berikutnya.

---

## 5. API internal EHIS (BFF)

Semua rute di `src/app/api/v1/eklaim/*`, pola `route()` ([API-RULES](API-RULES.md)): RBAC → Zod → Service →
`Result`→HTTP. Service memegang konektor + DAL ([EKL-R3](EKLAIM-WS-RULES.md)). Izin baru: `eklaim.view`,
`eklaim.koding`, `eklaim.grouping`, `eklaim.final`, `eklaim.kirim`, `eklaim.monitor`, `eklaim.konfigurasi`
([EG-07](EKLAIM-GAP.md)).

| ID | Metode & rute | Izin | Fungsi | Method E-Klaim |
|---|---|---|---|---|
| C-A01 | `GET /eklaim/kandidat?bulan=YYYY-MM&q=&kunjunganId=` | `eklaim.view:read` | Kunjungan ber-SEP yang belum diklaim + status kesiapan (gerbang EKL-FR-F*). `bulan` = bulan layanan (tanggal pulang, kalender RS) — disaring server, maks 2.000 episode; tanpa `bulan` = 200 terbaru. `kunjunganId` mengabaikan `bulan` | — |
| C-A02 | `GET /eklaim/klaim?bulan=YYYY-MM&kunjunganId=` | `eklaim.view:read` | Worklist klaim. `bulan` disaring lewat `klaim.periode_at` (terindeks), maks 2.000; tanpa `bulan` = 300 terbaru | — |
| C-A03 | `POST /eklaim/klaim` `{kunjunganId}` | `eklaim.koding:create` | Buat klaim dari episode | C-M01 → C-M04 |
| C-A04 | `GET /eklaim/klaim/:id` | `eklaim.view:read` | Detail: header, episode, koding, grouping terakhir, kesiapan, drift | — |
| C-A05 | `POST /eklaim/klaim/:id/data` | `eklaim.koding:update` | Kirim ulang data klaim dari sumber EHIS terkini | C-M04 |
| C-A06 | `PUT /eklaim/klaim/:id/koding/idrg` `{diagnosa[], prosedur[], expectedVersion}` | `eklaim.koding:update` | Simpan koding iDRG | C-M05, C-M07 |
| C-A07 | `POST /eklaim/klaim/:id/grouping` `{sistem, stage, pilihan?}` | `eklaim.grouping:update` | Grouping iDRG/INA-CBG stage 1/2 | C-M09/10/16/17 |
| C-A08 | `POST /eklaim/klaim/:id/idrg/final` · `/idrg/reedit` | `eklaim.grouping:update` | Kunci/buka iDRG | C-M11, C-M12 |
| C-A09 | `POST /eklaim/klaim/:id/inacbg/import` | `eklaim.grouping:update` | Import iDRG → INA-CBG | C-M13 |
| C-A10 | `PUT /eklaim/klaim/:id/koding/inacbg` | `eklaim.koding:update` | Perbaiki koding INA-CBG | C-M14, C-M15 |
| C-A11 | `POST /eklaim/klaim/:id/inacbg/final` · `/inacbg/reedit` | `eklaim.grouping:update` | Kunci/buka INA-CBG | C-M18, C-M19 |
| C-A12 | `POST /eklaim/klaim/:id/final` · `/reedit` | `eklaim.final:update` | Final klaim (cek gerbang) / buka | C-M20, C-M21 |
| C-A13 | `POST /eklaim/klaim/:id/kirim` `{expectedVersion}` | `eklaim.kirim:create` | Kirim individual **lewat antrean kirim** (EG-33): entri dibuat lalu dicoba langsung; server/pusat data tidak terjangkau (transport, `E2029`) → **200** dengan `kirim.status = "antre"`, diulang otomatis; galat bisnis → 4xx seperti biasa. Entri sudah menunggu → "proses sekarang"; sedang diproses → 409 | C-M23 (+ C-M24 sebelum kirim ulang) |
| C-A14 | `POST /eklaim/kirim-kolektif` `{klaimIds[]}` (1–500) | `eklaim.kirim:create` | Kirim banyak: klaim Final, tidak basi, mode = konektor, belum di antrean → entri antrean `kolektif` (201 `{dimasukkan, dilewati[{klaimId, noSep, alasan}]}`); diproses sesudah jawaban (`after`) lalu runner. Dipilih dari kelompok Siap kirim pada bulan layanan terpilih. **Sengaja tidak memakai `send_claim` per rentang (C-M22):** method itu mengirim SEMUA klaim final di E-Klaim pada rentang tanggal — termasuk yang basi di EHIS atau dibuat di luar EHIS — dan hasilnya tidak bisa diulang per SEP | C-M23 per SEP |
| C-A25 | `GET /eklaim/antrean` · `POST /eklaim/antrean/proses` · `POST /eklaim/antrean/:id/ulang` · `POST /eklaim/antrean/:id/batal` | baca `eklaim.view:read` · aksi `eklaim.kirim:create` | Konsol antrean kirim (EG-33): jumlah per status (aktif & ditahan seluruhnya, selesai 24 jam), entri + pasien/SEP/percobaan/jadwal/galat, `runnerAktif`, `sirkuitTerbuka`; proses entri jatuh tempo sekarang; kirim ulang entri ditahan/gagal (percobaan dari nol, dicek dulu lewat `get_claim_data`); hentikan entri menunggu/ditahan (klaim kembali "belum") | C-M23, C-M24 |
| C-A15 | `POST /eklaim/klaim/:id/status` `{expectedVersion}` · `POST …/status/manual` `{status, keterangan, expectedVersion}` | segarkan `eklaim.monitor:read` · manual `eklaim.monitor:update` | Segarkan status BPJS lewat WS · catat manual hasil verifikator (EKL-FR-G1, keterangan wajib untuk Pending/Tidak layak/Dispute) | C-M25 · — |
| C-A16 | `POST /eklaim/klaim/:id/tarik` | `eklaim.view:read` | Sinkron dari E-Klaim (adopsi suntingan di aplikasi E-Klaim) | C-M24, C-M06/08 |
| C-A17 | `GET /eklaim/klaim/:id/cetak` | `eklaim.view:read` | PDF klaim — `application/pdf` attachment, `no-store`, tidak disimpan di EHIS; hanya Final/Terkirim; dicatat log akses (domain `eklaim-cetak`) | C-M27 |
| C-A18 | `DELETE /eklaim/klaim/:id` `{alasan, expectedVersion}` | `eklaim.final:update` | Hapus klaim belum diproses (tahap Draft) | C-M26 |
| C-A19 | `GET /eklaim/referensi/:sistem/:jenis?q=` | `eklaim.koding:read` | Cari kode (iDRG/INA-CBG × diagnosa/prosedur), cache 24 jam | C-M28–31 |
| C-A20 | `POST /eklaim/klaim/:id/sitb` · `DELETE …/sitb` | `eklaim.koding:update` | Validasi/batal SITB | C-M33, C-M34 |
| C-A21 | `GET /eklaim/koneksi` · `POST /eklaim/koneksi/uji` | status `eklaim.view:read` (banner worklist; tanpa URL/kunci) · uji `eklaim.konfigurasi:read` | Status konektor + uji panggilan baca | C-M30 (`search_diagnosis` "A00") |
| C-A22 | `GET` · `PATCH /eklaim/konfigurasi` | `eklaim.konfigurasi:read` · `:update` | URL, kunci (tulis-saja), kode tarif (12 kode dikenal, huruf besar), bulan wajib RME. PATCH (bukan PUT): field absen = tidak diubah, `null` = kembali ke env. GET +asal nilai per isian (`konfigurasi`/`env`/`kosong`) · status koneksi + galat uji terakhir · `klaimTerdampak` · `versi` (hash isian, BUKAN `updatedAt` — uji koneksi ikut menulis baris). PATCH `versi` beda → 409 `CONFLICT_VERSION`, ditulis compare-and-set; kode tarif efektif berganti → klaim yang datanya sudah dikirim & belum terkirim ditandai **basi** dalam transaksi yang sama (`ditandaiBasi`) | — |
| C-A24 | `GET /eklaim/periode` | `eklaim.view:read` | Ringkasan periode layanan 7 bulan terakhir (bulan berjalan s.d. 6 bulan lalu = jendela kedaluwarsa): per bulan `batasAjuan` (tgl 10 bulan berikutnya) · `kedaluwarsaMulai` · kandidat `total/ri/rj/belumPulang` · klaim `total/ri/rj/perTahap/perStatusBpjs`; + `hariIni`, `bulanPengajuan` (tgl 1–10 → bulan lalu), `terpotong` (> 50.000 data). Episode kandidat disusun dengan inti yang SAMA dengan C-A01 (`gabungEpisode`) agar angka ringkasan = isi daftar | — |
| C-A23 | `GET/POST /eklaim/klaim/:id/catatan` · `PATCH/DELETE …/catatan/:catatanId` · `POST …/catatan/:catatanId/balasan` | baca `eklaim.view:read` · tulis `eklaim.catatan:create/update/delete` (baru — koder, verifikator internal, casemix) | Catatan (bisa disematkan) & komentar (bisa dibalas, ditandai selesai) internal RS. Teks polos 1–2000 karakter; ubah/hapus hanya penulis; `milikSaya` dihitung server. Tidak menaikkan `version` klaim | — (tidak dikirim ke E-Klaim) |
| C-A26 | `GET/POST /eklaim/klaim/:id/berkas` · `POST …/berkas/tarik` · `POST …/berkas/tarik-semua` · `PATCH/DELETE …/berkas/:berkasId` · `GET …/berkas/:berkasId/isi` | baca `eklaim.view:read` · tarik & unggah `eklaim.berkas:create` · keterangan `eklaim.berkas:update` · hapus `eklaim.berkas:delete` (baru — parity pemegang `eklaim.koding:update`) | Berkas pendukung klaim (EG-22). GET = `sumber[]` (8 jenis tarik: status `tersedia`/`tidak_ada`/`belum_siap`, ringkas, `wajib`, `berkasId`, `berubah`) + `berkas[]`. Tarik = PDF disusun server dari RME terkini (**SEP** — salinan data `bpjs.sep` kunjungan utama + rujukan, wajib, hanya SEP Terbit; batal/draf = `belum_siap` · resume medis · lab & rad tervalidasi · CPPT · triase IGD · tagihan & kuitansi) atau `claim_print` (hanya Final/Terkirim); satu tarikan hidup per jenis (tarik ulang = versi naik, keterangan tetap); `sumberHash` = sidik isi tanpa waktu cetak → `berubahDiRme`. Unggah multipart `berkas`+`jenis`+`keterangan?` (jenis unggah termasuk `sep` = cetakan SEP bertanda tangan peserta) (PDF/JPG/PNG ≤ 10 MB, jenis dari byte awal). Hapus ditolak bila klaim Terkirim. Isi = biner `no-store`, log akses domain `eklaim-berkas` | C-M27 (PDF klaim) |

Konvensi respons: DTO **tanpa** NIK, No. Kartu, atau isi payload mentah. Nomor kartu tampil termasker.
Setiap aksi tulis memakai `expectedVersion` (optimistic concurrency) dan kunci per `noSep` (C-SM).

### Status implementasi (2026-12-03, branch `feat/eklaim-be-board`)

| Lapis | Berkas | Status |
|---|---|---|
| Konektor | `src/lib/eklaim/server/` — crypto · kontrak Zod 34 method · errors · circuit · client (retry ≤2, sirkuit 4 gagal/30 dtk) · `mock/` ws.php tiruan | ✅ |
| Skema DB | `prisma/schema/eklaim.prisma` + migrasi `20261203120000_eklaim_init` · RBAC `20261203130000_rbac_eklaim` | ✅ (model Prisma: `EklaimAuditLog`, `EklaimKonfigurasi` — nama tabel tetap `audit_log`, `konfigurasi`) |
| DAL | `src/lib/dal/eklaim/` — klaimDal · sumberDal (kunjungan/SEP/klinis lintas schema) · auditDal · konfigurasiDal | ✅ |
| Service | `src/lib/services/eklaim/` — klaimService (C-A01–04, C-A18) · klaimSinkronService (C-A05, C-A13, C-A15, C-A16) · koneksiService (C-A21/22 + panggilan teraudit) · episodeService (C-D08) · isianKlaim (C-D02/04/05/06) · tarifRs (C-D03) · kesiapan · kunciSep | ✅ |
| Route BFF | C-A01–05, C-A13, C-A14, C-A15 (+manual), C-A16, C-A18, C-A21, C-A22, C-A25 | ✅ |
| Ruang kerja langkah 1 (branch `feat/eklaim-be-ruang-kerja`) | **C-A06** `kodingService.simpanKodingIdrg` — validasi tiap kode ke referensi iDRG (kode tak dikenal → 422 `kodeTakDikenal`), cek versi + tahap (Draft/IdrgGrouped) di dalam kunci SEP, kirim `idrg_diagnosa_set`/`idrg_procedure_set` hanya untuk jenis yang berubah (notasi C-T5, daftar kosong = `#`), lalu cerminkan ke `eklaim.koding` (`klaimDal.gantiKoding`, `grupSetting` untuk kode prosedur kembar, `imTidakBerlaku` dari referensi); koding berubah → tahap Draft (hasil grouping gugur, `ringkasGrouping` menyembunyikan run basi). Diagnosa berhasil tapi prosedur gagal → diagnosa dicerminkan tanpa menaikkan versi, Simpan ulang aman. **C-A19** `referensiService.cariKode` — cache 24 jam in-process (maks 1.500 kata cari / 20.000 kode, permintaan sama digabung), baris `validcode=0` dibuang, `im=1` → `berlakuInacbg=false`, urut kode persis → awalan → kata deskripsi, maks 30. FE: tab iDRG bisa mengubah & menyimpan koding di sumber server; padanan IM saran RME dicari lewat C-A19 (`usePadananIm`); grouping/final iDRG terkunci dengan catatan | ✅ |
| Uji kontrak dev (branch `feat/eklaim-uji-kontrak-dev`, 2026-12-04) | `npm run eklaim:uji-kontrak` (C-T8). Perbaikan dari hasilnya: `idrg_*_set` mengirim `nomor_sep` di metadata (sebelumnya E2030 → koding gagal di instance nyata) · `KodeIdrgRespons` `{string, expanded[]}` · `DataKlaimWs` mengikuti bentuk nyata (grouper `response_inacbg` null sebelum grouping — dulu membuat "Tarik" gagal validasi) · `tahapEklaim` membaca status dari `grouper.response_*` (IdrgFinal/InacbgFinal tak pernah terdeteksi) · adopsi duplikat `E2007` membaca id dari `get_claim_data` + tolak bila No. RM beda · klien menolak `META_KUNCI` kosong sebelum jaringan · **mode klaim** (C-T7) · ws.php tiruan disamakan dengan bentuk nyata | ✅ |
| Ruang kerja langkah 2 (branch `feat/eklaim-grouping-idrg`, 2026-12-04) | **C-A07** `groupingService.groupingKlaim` (iDRG; INA-CBG ditolak sampai langkah 3) — stage 1 butuh data klaim pernah tersimpan (`dataDikirimAt`) + diagnosa utama iDRG; stage 2 hanya opsi dari stage 1 terakhir (`#` = tolak semua), pilihan asing 422. **C-A08** `finalIdrg` (tolak hasil `36…`, top-up belum diputuskan, klaim basi → 409) / `reeditIdrg` (tahap IdrgFinal…InacbgFinal → IdrgGrouped, koding INA-CBG gugur). Versi & tahap dicek ulang di dalam kunci SEP; sesudah E-Klaim menerima, hasil dicatat tanpa penjaga versi (E-Klaim = sumber kebenaran). Galat kelas tahap → `adopsiDariEklaim` (tarik `get_claim_data` di dalam kunci) lalu galat dikembalikan (EKL-R11). Hasil grouper → `grouping_run` lewat `groupingMapper` yang juga dipakai tarik (C-A16). FE: `groupingIdrg` masuk `FITUR_SERVER` | ✅ |
| Ruang kerja langkah 3 (branch `feat/eklaim-inacbg`, 2026-12-04) | **C-A09** `importInacbgService.importInacbg` — hanya dari IdrgFinal; E2101 dari import diterima (import tetap terjadi); koding hasil import SELALU dibaca balik dari `get_claim_data` lalu dicerminkan lewat `kodingInacbgCermin` (kode tak dikenal referensi INA-CBG → `imTidakBerlaku` + galat header E2101 kelas `koding_inacbg`; `sumberKlinis` = kode iDRG asal); baca balik gagal → tahap tetap InacbgKoding + galat "tekan Tarik". **C-A10** `kodingService.simpanKodingInacbg` — satu jalur dengan iDRG (`ATURAN` per sistem): tahap InacbgKoding/InacbgGrouped, kode IM sisa import boleh disimpan, kode baru wajib dikenal referensi INA-CBG, berubah → InacbgKoding. **C-A07** INA-CBG stage 1/2 (special CMG, `#` = tolak semua; kode IM tersisa → 422 sebelum jaringan). **C-A11** `finalInacbg` (CBG valid, special CMG diputuskan, tidak basi, tanpa kode IM) / `reeditInacbg` (→ InacbgGrouped, hasil tetap). Tarik (C-A16) kini mencerminkan koding INA-CBG (`tahapEklaim`: iDRG final + `diagnosa`/`procedure` terisi → InacbgKoding). `nomor_sep` method INA-CBG dikirim di data + metadata (C-T4). FE: `inacbg` masuk `FITUR_SERVER`; izin koding (`eklaim.koding`) ≠ import/grouping/final (`eklaim.grouping`). Uji: service mock 37/37 · kontrak mock 40/40 | ✅ |
| Ruang kerja langkah 4 (branch `feat/eklaim-final-klaim`, 2026-12-05) | **C-A12** `finalKlaimService.finalKlaim` — hanya dari InacbgFinal; di dalam kunci SEP gerbang kepatuhan dihitung ULANG dari sumber terkini (`klaimService.gerbangKini`: kesiapan EKL-FR-F2/F3 + hash isian) — hash beda = basi (ditolak 409 + penanda `basi` diset walau detail belum dimuat), syarat `kurang` = 409 `FORBIDDEN_STATE` + `details.kesiapan`; hasil iDRG & INA-CBG terakhir wajib valid (dev menerima final INA-CBG `X…`, tahap bisa datang dari Tarik) → `claim_final {nomor_sep, coder_nik}` (NIK akun login) → tahap Final + `finalAt`/`finalBy`. `reeditKlaim` — hanya dari Final (Terkirim ditolak sebelum jaringan, E2039); → InacbgFinal, `finalAt`/`finalBy` kosong, status kirim kembali `belum`. Galat kelas tahap → tarik otomatis (EKL-R11). Tarik kini juga mengosongkan `finalBy` bila E-Klaim sudah dibuka. Rute `POST /eklaim/klaim/:id/final` · `/reedit` (`eklaim.final:update`). FE: kartu **Final klaim** di atas tab Koding INA-CBG (gerbang ringkas + tautan perbaikan, tombol terkunci beralasan; Final → jejak audit siapa/kapan + Buka final klaim + tautan kirim di daftar klaim; Terkirim → catatan E2039) + `FinalKlaimDialog` (final/buka); `finalKlaim` masuk `FITUR_SERVER`. Uji kontrak fase **I** (C-T8): `claim_final` → `klaim_status_cd` → `reedit_claim` → status kembali, TANPA `send_claim*` | ✅ |
| Validasi SITB (branch `feat/eklaim-sitb`, 2026-12-05) | **C-A20** `sitbService.validasiSitb` / `batalSitb` (RBAC `eklaim.koding:update`, route `POST`/`DELETE /eklaim/klaim/:id/sitb`) — hanya sebelum final klaim (sesudah final 409, E2009); validasi hanya bila klaim ber-diagnosa TB A15–A19 — **kode TB dari koding klaim (dx iDRG/INA-CBG) ATAU diagnosa klinis episode** (`klaimService.sitbKini`/`sitbDari`; dulu kesiapan hanya membaca diagnosa klinis dan `sitbValid` tidak pernah diisi → semua klaim TB tertahan permanen di gerbang final); nomor disimpan (`eklaim.klaim.sitb_nomor/_valid_at/_valid_by`, migrasi `20261205120000`) HANYA sesudah E-Klaim menyatakan valid; ganti nomor = batalkan dulu; nomor sama → tanpa panggilan; galat tahap → tarik dulu (EKL-R11). Kesiapan detail & `gerbangKini` kini mengisi `tb`+`sitbValid` dari status SITB klaim. `KlaimDetailDTO.sitb` (`berlaku`, `kodeTb`, `nomor`, `validAt`, `validOleh`). Tiruan: `sitb_validate`/`sitb_invalidate` menolak klaim final (E2009). FE: kartu **Register SITB** di atas tab Koding iDRG & INA-CBG (hanya bila berlaku/masih bernomor) — isian + Validasi, Batalkan validasi lewat dialog. Uji kontrak fase J. `get_claim_data` belum dibaca untuk SITB (letak kunci dicatat fase J) | ✅ |
| Cetak klaim (branch `feat/eklaim-cetak-klaim`, 2026-12-05) | **C-A17** `cetakKlaimService.cetakKlaim` (route `GET /eklaim/klaim/:id/cetak`, `eklaim.view:read`) — hanya klaim Final/Terkirim (lainnya 409 tanpa panggilan); `claim_print` di dalam kunci SEP; base64 → PDF dicek berawalan `%PDF-` (bukan PDF → `UPSTREAM_ERROR`); PDF diteruskan sebagai `application/pdf` attachment `no-store`, **tidak disimpan** (berkas = C-S09); klaim & versinya tidak berubah. Galat kelas tahap (`E2018` klaim belum final di E-Klaim) → tarik `get_claim_data` (EKL-R11); galat lain tidak ditulis ke header klaim. Jejak: audit `claim_print` + **log akses rekam medis domain `eklaim-cetak`** (EG-32). `route()` kini punya jawaban berkas biner `berkas(isi, {contentType, namaFile}, subjekAksesLog)` dan klien `api.berkas()` (galat tetap envelope JSON). FE: tombol **Unduh PDF klaim** di kepala ruang kerja (Final/Terkirim) — PDF diunduh, tidak ditampilkan di bingkai (CSP `frame-ancestors`/`object-src 'none'`); `cetak` masuk `FITUR_SERVER`; mode data contoh membuat PDF sederhana berlabel DATA CONTOH. Uji kontrak fase **I3** `claim_print` (isi PDF) | ✅ |
| Konfigurasi E-Klaim (branch `feat/eklaim-konfigurasi`, 2026-12-06) | Halaman `/ehis-eklaim/konfigurasi` (menu Pengaturan, gerbang `eklaim.konfigurasi:read` lewat `requireNavMenu`; ubah `:update`) di atas **C-A21/C-A22** yang sudah ada: status koneksi + Uji koneksi (otomatis sesudah alamat/kunci diganti) · kode tarif = matriks kelas × kepemilikan + RS khusus, dibanding Profil RS (saran + peringatan tidak cocok) · alamat ws.php + kunci tulis-saja · bulan wajib RME. Server: validasi kode tarif, penjaga `versi`, tandai basi klaim terdampak (`klaimDal.tandaiBasiDataTerkirim`). `KoneksiDTO.kodeTarifAda` → Klaim Board memberi banner bila koneksi belum dikonfigurasi/terputus atau kode tarif kosong (+ tautan Konfigurasi). Pesan galat E2014/grouping tidak lagi menyuruh mengisi env | ✅ |
| Periode klaim (branch `feat/eklaim-periode-klaim`, 2026-12-06) | **C-A24** `periodeService.ringkas` + saringan `bulan` di **C-A01/C-A02**. Bulan layanan = bulan tanggal pulang (disposisi terakhir kunjungan utama → `selesaiAt` → masuk), kalender RS. Klaim menyimpan acuan di **`klaim.periode_at`** (migrasi `20261206120000` + backfill + indeks) = tanggal pulang yang terakhir dikirim ke E-Klaim (selaras `send_claim` `date_type=1`, C-M22) — diisi saat buat klaim & kirim ulang data; klaim basi tetap di bulan lamanya sampai dikirim ulang. Kandidat: superset rentang (±3 hari) di DAL lalu disaring tepat di service. ID dipotong per 5.000 (batas parameter). FE: kartu **Periode layanan** di atas Daftar Klaim (‹ bulan › + Popover kisi bulan + Semua bulan + lini 7 bulan + rincian status batas/komposisi), `?bulan=` di URL, bawaan = bulan pengajuan; saringan bulan lokal di panel Klaim dihapus | ✅ |
| Antrean kirim (branch `feat/eklaim-antrean-kirim`, 2026-12-08) | **EG-33** `antreanKirimService` + kebijakan murni `antreanKebijakan` (uji 13/13): C-A13 lewat antrean, **C-A14** kirim kolektif per SEP, **C-A25** konsol; tabel C-S11; runner `instrumentation.ts`; `KlaimListItemDTO.kirim` + status `ditahan`. FE: kartu **Antrean kirim** di Klaim JKN (ubin status, rincian `<details>`, Proses sekarang / Kirim ulang / Hentikan, muat ulang 10 dtk selama ada yang menunggu), dialog kirim (satu = langsung, banyak = antrean), penanda "Di antrean kirim" di tabel. **[verifikasi dev]** bentuk `kemkes_dc_status`/`bpjs_dc_status` & `*_dc_status_cd` belum teruji (klaim uji tidak bisa final) | ✅ |
| Catatan & berkas klaim (branch `feat/eklaim-catatan-berkas`, 2026-12-08) | **C-A23** `catatanService` (tabel C-S10; ubah isi/hapus hanya penulis, sematkan = catatan, status = komentar) + **C-A26** `berkasService` (tabel C-S09 + `berkas_isi`; penyusun murni `dokumenKlaim` + `pdfSederhana` tanpa dependensi baru; uji `dokumenKlaim.test.ts`, `berkasIsi.test.ts`) — migrasi `20261209120000` + RBAC `eklaim.berkas:*`. Klien API kini mendukung unggah `FormData`. FE: tab **Berkas klaim** (meter dokumen wajib, Tarik semua, sorotan Berubah di RME, unggah seret-lepas, keterangan di tempat, pratinjau gambar / unduh PDF) + tab Catatan kini menulis lewat BFF; `catatan` & `berkas` masuk `FITUR_SERVER` | ✅ |
| Belum | **editor peta `tarif_rs` (C-D03, EG-08) — prioritas berikutnya** · rakit PDF gabungan `<No.SEP>.pdf` + Pengajuan ZIP (EG-22) | 📋 tahap berikutnya |

Klien browser [api/eklaim/klaim.ts](../src/lib/api/eklaim/klaim.ts) memanggil BFF untuk semua fungsi Board, koding iDRG,
dan cari kode. Ruang kerja dibuka bertahap lewat `FITUR_SERVER`/`fiturTersedia` (banner "Sudah lewat server /
Menyusul" di ruang kerja); fungsi yang belum punya backend menolak dengan pesan jelas di sumber `server` dan tetap
bisa dicoba penuh dengan `NEXT_PUBLIC_EKLAIM_SUMBER=contoh`.

---

## 6. Skema DB `eklaim` (migrasi `20261203120000_eklaim_init`)

Schema Postgres baru `eklaim`. Konvensi [BACKEND-FLOWS §9](BACKEND-FLOWS.md): uuid v7, `timestamptz`, soft-delete
untuk header, append-only untuk riwayat.

| ID | Tabel | Isi pokok | Catatan |
|---|---|---|---|
| C-S01 | `klaim` | `id`, `noSep` (unik), `kunjunganUtamaId`, `patientId`, `payorId`, `jenisRawat`, `tahap` (C-SM), `statusBpjs`, `statusBayar`, `eklaimPatientId`, `eklaimAdmissionId`, `hospitalAdmissionId`, `idrgFinalAt`, `inacbgFinalAt`, `finalAt`, `finalBy`, `terkirimKemkesAt`, `terkirimBpjsAt`, `dataHash`, `basi` (bool + alasan), `lastPulledAt`, `mode` (`mock`/`dev`/`prod`, migrasi `20261204140000`), `periodeAt` (acuan bulan layanan, migrasi `20261206120000`, terindeks), `version` | 1 baris per SEP. `basi=true` bila sumber EHIS berubah setelah data dikirim. `mode` = instance E-Klaim tempat klaim dibuat; panggilan ditolak bila beda dengan mode konektor (C-T7) |
| C-S02 | `klaim_kunjungan` | `klaimId`, `kunjunganId`, `peran` (`utama`/`pra_admisi`) | Episode IGD→RI (C-D08). Unik `kunjunganId` aktif |
| C-S03 | `koding` | `klaimId`, `sistem` (`idrg`/`inacbg`), `jenis` (`dx`/`px`), `urutan`, `kode`, `deskripsi` (snapshot), `jumlah`, `grupSetting`, `sumberTabel`+`sumberId`, `imTidakBerlaku`, `authorPegawaiId`, timestamps, `deletedAt` | Kode sama boleh berulang (setting berbeda) |
| C-S04 | `grouping_run` | `klaimId`, `sistem`, `stage`, `pilihan` (topup/special CMG), `kodeHasil` (DRG/CBG), `mdc`, `costWeight`, `tarif` (Int Rp), `statusCd`, `respons` JSONB (tanpa PII), `logicVersion`, `scriptVersion`, `oleh`, `at` | Append-only. Sumber angka analitik iDRG vs INA-CBG |
| C-S05 | `data_snapshot` | `klaimId`, `payload` JSONB (C-D02 tanpa identitas), `tarifRs` JSONB 18 kategori, `invoiceRefs` (id+version), `hash`, `dikirimAt` | Bukti apa yang dikirim; dasar deteksi basi |
| C-S06 | `status_bpjs` | `klaimId`, `status`, `keterangan`, `sumber` (`ws`/`manual`), `tanggal`, `oleh` | Riwayat Layak/Pending/Tidak Layak/Dispute/Dibayar |
| C-S07 | `audit_log` | `method`, `noSepHash`, `requestHash`, `errorNo`, `kode`, `durasiMs`, `percobaan`, `actor`, `actorRole`, `mode`, `at` | 1 baris per panggilan. Retensi mengikuti kebijakan audit BPJS (5 tahun) |
| C-S08 | `konfigurasi` | singleton: `baseUrl`, `kunciEnc`, `kunciDiubahAt`, `kodeTarif`, `tanggalWajibRme`, `mode` | Kunci dienkripsi `pii.ts`; tidak ada endpoint baca kunci |
| C-S09 | `berkas` + `berkas_isi` (migrasi `20261209120000`; jenis `sep` ditambah `20261210120000`) | `klaimId`, `jenis` (14), `sumber` (`rme`/`eklaim`/`unggahan`), `namaFile`, `mime`, `ukuran`, `hashIsi` (SHA-256 isi asli), `sumberHash` (sidik data sumber), `sumberRingkas`, `tteStatus`, `keterangan` (≤ 500), `versi`, `dibuatOleh(+UserId)`, `diperbaruiOleh`, timestamps, `deletedAt`/`dihapusOleh` · `berkas_isi.isiEnc` (bytea AES-256-GCM, kunci PII) | Unik parsial satu tarikan hidup per (klaim, jenis) untuk sumber `rme`/`eklaim`. Hapus = soft-delete metadata + buang isi. Isi dipisah dari metadata agar daftar tidak memuat bytea; pindah ke storage objek bila volume besar |
| C-S11 | `kirim_antrean` (migrasi `20261208120000`) | `klaimId`, `asal` (`individual`/`kolektif`), `status` (`menunggu`/`diproses`/`berhasil`/`ditahan`/`gagal`/`dibatalkan`), `percobaan` (maks 10), `perluCek`, `jadwalAt`, `mulaiAt`, `selesaiAt`, `galat` (GalatEklaimDTO), `keterangan`, `dimintaOleh(+UserId)`, `dibatalkanOleh` | EG-33. Unik parsial satu entri aktif (`menunggu`/`diproses`) per klaim. Transport/`E2029` → menunggu, jeda 1·2·4…60 menit, `perluCek` (baca `get_claim_data` dulu, anti kirim ganda); sirkuit terbuka tidak dihitung; konfigurasi → ditahan + tick berhenti (kecuali MODE → gagal); kontrak → ditahan; bisnis → gagal. Sebagian terkirim → diulang sampai lengkap. Macet `diproses` > 10 menit → menunggu. `klaim.kirim_status` = turunan (`antre`/`ditahan`/`terkirim`/`gagal`/`belum`). Buka final klaim membatalkan entri menunggu. Runner `instrumentation.ts` tiap `EKLAIM_ANTREAN_INTERVAL_MS` (bawaan 60 dtk, `0` = mati); mode mock: `EKLAIM_TIRUAN_PUSAT_DATA=putus` → kirim dijawab `E2029` |
| C-S10 | `catatan` | `klaimId`, `jenis` (`catatan`/`komentar`), `topik` (`umum`/`koding_idrg`/`koding_inacbg`/`tarif_rs`/`berkas`), `isi` (teks polos ≤ 2000), `authorPegawaiId`, `peranSaatMenulis`, `disematkan`, `status` (`terbuka`/`selesai`, komentar saja), `selesaiOleh`, `selesaiAt`, `parentId` (balasan), timestamps, `deletedAt` | Soft-delete; balasan = baris anak ber-`parentId`. Data internal RS, tidak masuk payload E-Klaim |

Tambahan di luar schema `eklaim`:

- `encounter.Kunjungan.caraMasukKlaim` (enum C-D04) · status `Claimed` dipakai saat klaim terkirim ([EG-25](EKLAIM-GAP.md)).
- `master.RsProfil.kodeTarifInacbg`, `kodeRsKemenkes` ([EG-19](EKLAIM-GAP.md)).
- `master.Obat.programKlaim` (`kronis`/`kemoterapi`/null) · `master.Bmhp.kategoriKlaim` (`alkes`/`bmhp`/`sewa_alat`).
- Tabel pemetaan kategori billing/katalog → kunci `tarif_rs` (C-D03).

---

## 7. Mesin status klaim (C-SM)

Dua dimensi terpisah agar tidak tercampur: **tahap** (pipeline E-Klaim, dikendalikan EHIS) dan **status BPJS**
(hasil verifikasi, dari luar).

```mermaid
stateDiagram-v2
    [*] --> Draft: new_claim + set_claim_data
    Draft --> IdrgGrouped: grouper idrg (stage 1/2)
    IdrgGrouped --> Draft: koding iDRG diubah
    IdrgGrouped --> IdrgFinal: idrg_grouper_final
    IdrgFinal --> IdrgGrouped: idrg_grouper_reedit (hasil tetap, INA-CBG gugur)
    IdrgFinal --> InacbgKoding: idrg_to_inacbg_import
    InacbgKoding --> InacbgGrouped: grouper inacbg (stage 1/2)
    InacbgGrouped --> InacbgKoding: koding INA-CBG diubah
    InacbgGrouped --> InacbgFinal: inacbg_grouper_final
    InacbgFinal --> InacbgGrouped: inacbg_grouper_reedit (hasil tetap)
    InacbgGrouped --> IdrgGrouped: idrg_grouper_reedit (koding & hasil INA-CBG gugur; juga dari InacbgKoding/InacbgFinal)
    InacbgFinal --> Final: claim_final (gerbang lolos)
    Final --> InacbgFinal: reedit_claim
    Final --> Terkirim: send_claim / send_claim_individual
    Terkirim --> [*]
```

| Status BPJS | Arti | Sumber |
|---|---|---|
| `BelumDiverifikasi` | Terkirim, belum ada hasil | Bawaan sesudah kirim |
| `Layak` | Lolos verifikasi | `get_claim_status` / input manual |
| `Pending` | Dikembalikan verifikator dengan catatan; RS konfirmasi/revisi | idem |
| `TidakLayak` | Ditolak | idem |
| `Dispute` | Sengketa klaim (dulu "Banding" di mock EK6) | idem |
| `Dibayar` | Masuk pembayaran | Rekonsiliasi (P2) |

Aturan:

- Satu klaim hanya boleh punya **satu panggilan tulis berjalan** (kunci per `noSep`), karena E-Klaim memproses
  tahap berurutan.
- Perubahan data sumber (invoice dibuka ulang, diagnosa klinis berubah, kunjungan di-reopen) setelah `Draft`
  → `basi=true`. Klaim basi tidak bisa `Final` sampai data dikirim ulang (C-A05).
- Revisi klaim `Pending` dari BPJS: `reedit_claim` diizinkan hanya bila E-Klaim mengizinkan (status kirim);
  bila ditolak (`E2039`), alur revisi mengikuti prosedur BPJS (di luar WS) dan dicatat manual.
- Pemetaan ke `ClaimStatus` mock lama (13 status) dijelaskan di [EKLAIM-GAP.md EG-02](EKLAIM-GAP.md).
