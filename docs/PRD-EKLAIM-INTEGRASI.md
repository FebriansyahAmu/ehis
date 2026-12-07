# PRD — Integrasi E-Klaim (iDRG & INA-CBG) ke EHIS

> **Status:** draf analisis, belum ada kode · **Tanggal:** 2026-12-03 · **Pemilik:** tim pengembang EHIS + casemix RS
> **Turunan dari:** [PRD-KEPATUHAN-REGULASI-2027.md](PRD-KEPATUHAN-REGULASI-2027.md) epik **E4 E-Klaim backend**
> (FR-4.1–FR-4.7). Dokumen ini merinci E4 menjadi kebutuhan yang bisa dikerjakan.
>
> | Dokumen pasangan | Isi | ID |
> |---|---|---|
> | [EKLAIM-WS-CONTRACTS.md](EKLAIM-WS-CONTRACTS.md) | Kriptografi, 34 method, pemetaan data EHIS → E-Klaim, kode galat, API internal, skema DB, mesin status | `C-*` |
> | [EKLAIM-WS-RULES.md](EKLAIM-WS-RULES.md) | Aturan wajib menulis konektor | `EKL-R*` |
> | [EKLAIM-GAP.md](EKLAIM-GAP.md) | Apa yang belum dipenuhi EHIS + koreksi asumsi lama | `EG-*` |
>
> Kebutuhan di dokumen ini memakai ID `EKL-FR-<epik><no>` dan menautkan kontrak (`C-*`) serta gap (`EG-*`).

---

## 1. Ringkasan

- **E-Klaim bukan layanan internet.** Ia aplikasi Kemenkes yang **terpasang di server RS**. SIMRS memanggil
  `http://<server>/E-Klaim/ws.php` di jaringan lokal dengan payload terenkripsi AES-256-CBC. E-Klaim yang
  meneruskan klaim ke pusat data Kemenkes dan BPJS. EHIS tidak mengirim klaim langsung ke BPJS.
- **Versi 5.10.x mewajibkan dua jalur koding per klaim:** koding & grouping **iDRG** (ICD-10-IM / ICD-9-CM-IM)
  difinalkan dulu, lalu di-**import ke INA-CBG** (ICD-10 2010 / ICD-9-CM), dikoreksi, di-grouping, difinalkan.
  Per Desember 2026 **tarif yang dibayar masih INA-CBG** (PMK 3/2023); iDRG masih uji coba dan tidak mengubah
  nilai klaim. Jadi setiap klaim punya **dua hasil resmi** dari E-Klaim.
- **Regulasi mempercepat kebutuhan:** SEB 30 Juli 2026 (Kemenkes, BPJS, Kemendagri, KPK, BSSN) menetapkan
  "No RME, No Claim". Mulai **klaim bulan layanan Juni 2027**, BPJS tidak lagi memakai PDF sebagai dasar
  verifikasi (kecuali pengecualian terbatas). Resume medis dan ringkasan pulang wajib ber-TTE tersertifikasi,
  identitas berbasis NIK tervalidasi, data RME terkirim ke SATUSEHAT.
- **Kondisi EHIS:** modul `/ehis-eklaim` lengkap secara tampilan (EK0–EK9) tetapi **100% data tiruan**, dan
  kontrak adapter tiruannya **tidak sesuai** WS nyata (mengasumsikan REST ber-token, tarif per tingkat
  kompetensi, kelas KRIS, dan pilihan salah satu iDRG *atau* INA-CBG). Sebaliknya, sumber data hulu sudah kuat:
  kunjungan, SEP, diagnosa, tindakan, order, disposisi, resume medik, dan invoice Final sudah di DB.
- **Rekomendasi:** EHIS melakukan **bridging penuh** (buat klaim → data → koding → grouping → final → kirim →
  status) dengan E-Klaim sebagai sumber kebenaran hasil, ditambah **sinkron tarik** agar suntingan koder di
  aplikasi E-Klaim tidak hilang, dan **gerbang kepatuhan** SEB yang aktif per bulan layanan. Target: alur
  inti (P0) siap uji paralel April–Mei 2027 dan dipakai untuk klaim bulan layanan Juni 2027.

---

## 2. Latar belakang & regulasi

| Ketentuan | Isi yang relevan | Berlaku | Keyakinan sumber |
|---|---|---|---|
| Manual WS E-Klaim 5.10.7 | 34 method; alur iDRG → import → INA-CBG; grouper iDRG stage 2 (top-up) sejak 20260403 | Sekarang | Tinggi (manual resmi dari pengguna + mirror changelog) |
| SE Menkes HK.02.02/MENKES/936/2025 | Uji coba iDRG; koding iDRG di E-Klaim tidak mengubah besaran klaim | Sejak 30 Sep 2025 | Sedang (sumber sekunder) |
| PMK 3/2023 | Tarif INA-CBG yang dibayar | Masih berlaku | Tinggi |
| Uji coba reformasi JKN (Bandung, Makassar, Tulungagung, Muara Enim) | 94 RS; tarif iDRG belum berlaku nasional | 2026 | Sedang (berita) |
| SEB 30 Juli 2026 | No RME, No Claim; TTE tersertifikasi untuk dokumen RME pendukung klaim; NIK tervalidasi; RME terkirim ke SATUSEHAT | Transisi mulai klaim bulan layanan **Agustus 2026** (RS siap); **wajib klaim bulan layanan Juni 2027** | Sedang–tinggi (berita + rilis Kemenkes; naskah SEB belum dibaca langsung) |
| Pengecualian PDF sesudah Juni 2027 | Gangguan sistem; dokumen belum tercakup RME; keterbatasan jaringan berbukti surat; daerah DBTFMS. Klaim pending/dispute/verifikasi ulang dari sebelum aturan tetap boleh PDF | Juni 2027 | Sedang (tafsir vendor) |
| Tenggat pengajuan | Umumnya tanggal 10 bulan berikutnya; kedaluwarsa 6 bulan sejak layanan | Berjalan | Sedang — **perlu dikonfirmasi** ke kantor cabang BPJS (Q-E13) |

Catatan: satu sumber berita menyebut "1 Juli 2027", sumber lain "klaim bulan layanan Juni 2027". Keduanya
konsisten bila dibaca sebagai: layanan Juni 2027 diklaim sejak awal Juli 2027. Konsekuensinya, **TTE dan
pengiriman RME harus berjalan sejak 1 Juni 2027** (dokumen dibuat saat layanan), sedangkan jalur klaim
elektronik harus siap paling lambat awal Juli 2027.

---

## 3. Temuan analisis manual WS 5.10.x

| No | Temuan | Dampak ke EHIS | Rujukan |
|---|---|---|---|
| T1 | Server E-Klaim lokal, HTTP di LAN, payload AES-256-CBC + HMAC 10 byte, kunci 64-hex dari menu Setup → Integrasi → SIMRS | Konektor server-only; kunci terenkripsi di DB; jaringan dibatasi | C-T1–T3, EKL-R1, R8 |
| T2 | `set_claim_data` inkremental; `coder_nik` dan `payor_id` wajib | Builder payload dari DB; NIK koder dari akun login | C-M04, C-D02 |
| T3 | Notasi `#` dan `+N`; kode prosedur boleh berulang untuk setting berbeda | Model koding klaim terpisah dari tabel prosedur klinis | C-T5, EG-05, EG-06 |
| T4 | iDRG harus final sebelum import INA-CBG; kode IM tidak berlaku di INA-CBG (`E2101`) | Dua lapis koding per klaim; layar koreksi pasca-import | C-M11–C-M19 |
| T5 | Grouper dua tahap: top-up iDRG dan special CMG INA-CBG hanya bila ditawarkan | UI pilihan top-up/special CMG; simpan pilihan | C-M10, C-M17 |
| T6 | Hasil tak bisa di-grouping: iDRG berawalan `36`, INA-CBG berawalan `X`; daftar kode ungroupable rinci (kelamin, umur, kode pelengkap) | Pra-cek lokal sebelum grouping | C-E2 |
| T7 | `tarif_rs` 18 kategori, termasuk obat kronis, kemoterapi, alkes, sewa alat, darah, rehabilitasi | Tabel pemetaan kategori billing → E-Klaim | C-D03, EG-08 |
| T8 | Data klinis khusus: ICU LOS, ventilator, ADL, berat lahir, APGAR, persalinan, kantong darah, dializer, alteplase | Banyak belum ada di EHIS | EG-10, EG-14–EG-18 |
| T9 | TB (A15–A19) wajib `sitb_validate`; tanpa itu final ditolak (`E2066`) | Isian No. Register SITB + validasi | C-M33, EG-16 |
| T10 | `get_claim_status` butuh cons-id BPJS diisi di setup E-Klaim | Status BPJS bisa via WS bila dikonfigurasi; fallback input manual | C-M25, EG-23 |
| T11 | `claim_print` mengembalikan PDF base64 | Berkas klaim resmi bisa disimpan/diunduh | C-M27 |
| T12 | Galat bertipe `E2001`–`E2066`, `E2099`; duplikat SEP mengembalikan daftar `duplicate[]` | Klasifikasi galat → perilaku UI; adopsi duplikat | C-E1, EKL-R12 |
| T13 | Tidak ada sandbox publik; contoh manual memakai nomor SEP uji | Perlu instance E-Klaim uji terpisah | EKL-R7, EG-29 |

---

## 4. Kondisi EHIS saat ini

**Sudah ada dan bisa langsung dipakai sebagai sumber klaim:**

| Data | Tempat | Catatan |
|---|---|---|
| Kunjungan (unit, waktu masuk, DPJP, kelas, kelas hak, titipan, status, lock) | `encounter.Kunjungan` | Status `Billed`/`Claimed` sudah ada di enum, belum dipakai |
| SEP (no. SEP, kartu, kelas hak, naik kelas, pembiayaan, COB, poli eksekutif, laka) | `bpjs.SEP` | Penerbitan SEP nyata masih tiruan (konektor BPJS) |
| Diagnosa ICD-10 & prosedur ICD-9-CM klinis | `medicalrecord.Diagnosa`, `DiagnosaProsedur` | ICD WHO, bukan edisi IM |
| Tindakan, Resep, Lab, Rad, BMHP + harga snapshot | `medicalrecord.*Order`, `TindakanMedis` | |
| Disposisi (jenis, waktu keluar) | `medicalrecord.Disposisi` | Langsung terpetakan ke `discharge_status` |
| Resume medik + stempel TTE (tiruan) | `medicalrecord.ResumeMedik` | TTE tersertifikasi = epik E2 |
| Tanda vital (sistole/diastole) | `medicalrecord.Observation` | |
| Alokasi bed & mutasi (dasar hari ICU dan naik kelas) | `encounter.BedAllocation`, `Mutasi` | |
| Invoice Final beku per kunjungan | `billing.Invoice` + `InvoiceItem` | 8 kategori billing, bukan 18 |
| NIK pegawai terenkripsi | `master.Pegawai.nikEnc` | Sumber `coder_nik` |
| Log akses rekam medis | `auth.akses_rekam_medis` | Dipakai untuk cetak/berkas klaim |

**Tampilan `/ehis-eklaim` (EK0–EK9) dan nasibnya:**

| Halaman/komponen | Nasib | Kebutuhan |
|---|---|---|
| Beranda (KPI, pipeline) | Dipertahankan, data diganti nyata | EKL-FR-I1 |
| Klaim Board (worklist 11 kolom, bulk) | Dipertahankan; kolom tahap + status BPJS + kesiapan | EKL-FR-B1, F1 |
| Klaim Detail tab Berkas | Dipertahankan; isi = daftar berkas RME + PDF `claim_print` | EKL-FR-F4, E5 |
| Tab Coding | Dirombak: dua lapis (iDRG lalu INA-CBG), pencarian lewat E-Klaim | EKL-FR-C1–C4 |
| Tab Grouper | Dirombak: hasil nyata iDRG **dan** INA-CBG berdampingan, top-up/special CMG | EKL-FR-D1–D4 |
| Tab Submission | Dirombak: final + kirim + status kirim pusat data | EKL-FR-E1–E3 |
| Tab Audit/Timeline | Dipertahankan; sumber `eklaim.audit_log` + riwayat tahap | EKL-FR-J2 |
| iDRG Calculator | Diturunkan jadi "Simulasi" berlabel estimasi, atau dihapus | EKL-R11 |
| Banding | Diganti istilah BPJS: **Dispute klaim** (P2) | EKL-FR-G3 |
| Reconciliation, Dashboard | P2, data nyata menyusul | EKL-FR-I2, I3 |
| Adapter `iDRGGrouperAdapter`, `inaCbgLegacyAdapter`, `vClaimAdapter`, `groupingResolver` | Diganti konektor E-Klaim nyata | EG-02 |

---

## 5. Perbandingan implementasi di RS/SIMRS lain

Sumber publik tentang cara SIMRS lain berintegrasi dengan E-Klaim terbatas dan banyak berupa blog vendor.
Pola yang konsisten terlihat:

| Model | Cara kerja | Contoh/temuan | Kelebihan | Kekurangan |
|---|---|---|---|---|
| M1 Entri manual | Petugas mengetik ulang data SIMRS ke aplikasi E-Klaim | Masih umum di RS kecil | Tanpa integrasi | Salah ketik, lambat, tidak memenuhi SEB |
| M2 Bridging "kirim data" | SIMRS mengirim identitas dari SEP + tarif (`new_claim`, `set_claim_data`); koder grouping & final di aplikasi E-Klaim | Modul bridging INA-CBG menarik identitas dari server SEP agar petugas tak mengetik ulang; SIMGOS v2 Kemenkes terintegrasi BPJS & SATUSEHAT | Cepat dibangun; koder tetap di aplikasi yang dikenal | Hasil grouping tidak kembali ke SIMRS kecuali ditarik; dua tempat kerja |
| M3 Bridging penuh | Koding, grouping, final, kirim, cetak dari SIMRS; E-Klaim sebagai mesin | Pustaka pembungkus `ws.php` per method (mis. paket PHP/Laravel publik) menunjukkan pola ini lazim | Satu tempat kerja, data klinis langsung jadi saran koding, audit lengkap | Lebih banyak pekerjaan; harus mengikuti perubahan versi E-Klaim |
| M4 Audit pra-kirim | Alat terpisah memeriksa ekspor TXT E-Klaim (readmisi < 30 hari, fragmentasi episode) | Ditawarkan vendor audit; bisa jalan tanpa API | Mengurangi pending | Terlambat (sesudah koding), data dobel |
| M5 Bantuan koding AI | Saran kode iDRG dari teks klinis | RS Sari Asih Bintaro (materi PERSI 2025) | Kecepatan & konsistensi | Perlu validasi koder; risiko upcoding |

**Keputusan yang diusulkan untuk EHIS:** **M3** sebagai jalur utama, dengan **sinkron tarik** dari model M2
(koder masih boleh menyelesaikan di aplikasi E-Klaim; EHIS menarik hasilnya lewat `get_claim_data`),
**pra-cek M4 dibangun di dalam EHIS** (data klinis sudah di tangan, jadi pemeriksaan bisa sebelum grouping), dan
M5 sebagai P2. Alasan: SEB menuntut data klaim berasal dari RME; EHIS sudah memegang RME, invoice, dan SEP dalam
satu basis data, sehingga keunggulan M3 paling besar di sini.

---

## 6. Persona & peran

| Persona | Tugas utama | Izin (usulan, [EG-07](EKLAIM-GAP.md)) |
|---|---|---|
| Koder casemix | Koding iDRG & INA-CBG, grouping, final koding | `eklaim.view`, `eklaim.koding`, `eklaim.grouping` |
| Verifikator internal RS | Cek kelengkapan & kewajaran, final klaim | + `eklaim.final` |
| Tim/admin klaim | Kirim, cetak, pantau status BPJS, tindak lanjut pending | `eklaim.view`, `eklaim.kirim`, `eklaim.monitor` |
| Kepala casemix / keuangan | Dashboard, selisih tarif, tenggat | `eklaim.view`, `eklaim.monitor` |
| DPJP | Menandatangani resume (TTE) — prasyarat, bukan pengguna modul | (klinis) |
| Admin TI | URL, kunci, rotasi, kode tarif | `eklaim.konfigurasi` |

Koder wajib terdaftar dengan NIK yang sama di aplikasi E-Klaim (galat `E2006` bila tidak).

---

## 7. Lingkup

**Masuk (tahap ini):** penjamin **JKN** (`payor_id=3`) untuk RI, RJ, dan IGD; alur penuh buat → kirim → status;
gerbang kepatuhan SEB; sinkron dua arah; audit.

**Tidak masuk:** asuransi swasta & Jamkesda (bukan jalur E-Klaim; perlu modul klaim sendiri, [EG-31](EKLAIM-GAP.md)) ·
program khusus non-SEP (`generate_claim_number`: COVID-19, KIPI, bayi baru lahir, co-insidense) · penerbitan TTE
(epik E2) · pengiriman SATUSEHAT (epik E1) · validasi NIK Dukcapil (epik E3) · pembayaran/rekonsiliasi nyata (P2).
EHIS hanya **membaca** status ketiga epik tersebut sebagai gerbang.

---

## 8. Alur integrasi

### 8.1 Alur per klaim

```mermaid
sequenceDiagram
    autonumber
    participant K as Koder (EHIS UI)
    participant S as EHIS Service
    participant DB as DB EHIS
    participant E as Server E-Klaim (LAN)
    participant P as Pusat data Kemenkes/BPJS
    K->>S: Buat klaim (kunjungan ber-SEP, selesai)
    S->>DB: cek kesiapan + kunci noSep
    S->>E: new_claim (identitas)
    E-->>S: patient_id, admission_id
    S->>E: set_claim_data (tanggal, kelas, tarif_rs, coder_nik, payor)
    K->>S: Simpan koding iDRG (saran dari diagnosa klinis)
    S->>E: idrg_diagnosa_set + idrg_procedure_set
    K->>S: Grouping iDRG
    S->>E: grouper stage 1 (idrg) [+ stage 2 top-up]
    E-->>S: response_idrg (DRG, cost weight, topup_options)
    K->>S: Final iDRG
    S->>E: idrg_grouper_final → idrg_to_inacbg_import
    K->>S: Koreksi kode IM tak berlaku, grouping INA-CBG
    S->>E: inacbg_*_set → grouper stage 1 [+ stage 2 special CMG] → inacbg_grouper_final
    K->>S: Final klaim (verifikator)
    S->>DB: gerbang kepatuhan (invoice Final, SITB, TTE/NIK/SATUSEHAT bila wajib)
    S->>E: claim_final
    K->>S: Kirim
    S->>E: send_claim_individual
    E->>P: teruskan klaim
    E-->>S: status kirim per pusat data
    S->>E: get_claim_status (berkala)
    S->>DB: tahap, grouping_run, status_bpjs, audit
```

### 8.2 Tahap & status

Dua dimensi: **tahap** pipeline E-Klaim (Draft → iDRG grouped → iDRG final → INA-CBG koding → INA-CBG grouped →
INA-CBG final → Final → Terkirim) dan **status BPJS** (Belum diverifikasi → Layak / Pending / Tidak layak /
Dispute → Dibayar). Rincian dan aturan basi: [C-SM](EKLAIM-WS-CONTRACTS.md#7-mesin-status-klaim-c-sm).

### 8.3 Hubungan dengan modul lain

| Modul | Arah | Isi |
|---|---|---|
| Registrasi / BPJS (V-Claim) | → klaim | SEP terbit = syarat klaim; nomor kartu, kelas hak, naik kelas, COB |
| Rekam medis (IGD/RI/RJ) | → klaim | Diagnosa & prosedur klinis = saran koding; disposisi; tanda vital; resume |
| Billing | → klaim | Invoice **Final** episode = `tarif_rs`. Invoice dibuka ulang → klaim basi |
| SATUSEHAT (`/ehis-fhir`) | → gerbang | Encounter episode terkirim (wajib sejak bulan layanan Juni 2027) |
| TTE (epik E2) | → gerbang | Resume medik & ringkasan pulang ber-TTE tersertifikasi |
| NIK Dukcapil (epik E3) | → gerbang | NIK pasien & penanda tangan tervalidasi |
| Kunjungan | ← klaim | Status `Claimed` saat terkirim; kunjungan yang sudah diklaim memberi peringatan saat di-reopen |

---

## 9. Fitur yang paling sering dipakai

Urutan menurut frekuensi kerja tim casemix sehari-hari (dasar prioritas UI):

| Peringkat | Fitur | Frekuensi | Persona | Kebutuhan |
|---|---|---|---|---|
| 1 | Worklist "siap dikoding" per tanggal pulang & unit, dengan alasan belum siap | Harian, terus-menerus | Koder | EKL-FR-B1, F1 |
| 2 | Koding iDRG dari saran diagnosa klinis + pencarian kode IM | Puluhan–ratusan kali/hari | Koder | EKL-FR-C1, C2 |
| 3 | Grouping iDRG + pilih top-up → final | Per klaim | Koder | EKL-FR-D1, D2 |
| 4 | Import ke INA-CBG, ganti kode IM tak berlaku, grouping, special CMG → final | Per klaim | Koder | EKL-FR-C4, D3 |
| 5 | Final klaim + kirim individual | Harian | Verifikator, tim klaim | EKL-FR-E1, E3 |
| 6 | Cetak klaim & berkas | Per klaim / atas permintaan | Tim klaim | EKL-FR-E5, F4 |
| 7 | Re-edit untuk revisi (salah koding, data berubah, pending) | Mingguan | Koder | EKL-FR-D2, E2, B8 |
| 8 | Status BPJS & daftar pending + catatan verifikator | Mingguan | Tim klaim | EKL-FR-G1, G2 |
| 9 | SEP terbit belum diklaim + hitung mundur tenggat | Harian (cek), bulanan (tutup buku) | Kepala casemix | EKL-FR-G4 |
| 10 | Selisih tarif RS vs INA-CBG (dan iDRG) per kasus/DPJP | Bulanan | Manajemen | EKL-FR-D5, I3 |
| 11 | Kirim kolektif bulan berjalan | Bulanan | Tim klaim | EKL-FR-E4 |
| 12 | Penyelesaian duplikat SEP & validasi SITB | Sesekali | Koder | EKL-FR-B3, C5 |

Implikasi desain: worklist dan ruang kerja koding harus **cepat dengan papan ketik** (cari kode, Enter,
pindah baris), memuat hasil iDRG dan INA-CBG dalam satu layar, dan selalu menunjukkan *kenapa* sebuah klaim belum
bisa final.

---

## 10. Kebutuhan fungsional

Prioritas: **P0** = wajib untuk klaim JKN bulan layanan Juni 2027 · **P1** = penting, menyusul cepat · **P2** = nanti.

### Epik A — Fondasi konektor

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-A1 | Konektor server-only: enkripsi/dekripsi, verifikasi signature waktu-konstan, amplop, parse Zod per method | P0 | C-T1–C-T4, EKL-R6 | EG-01 |
| EKL-FR-A2 | Mode `mock`/`dev`/`prod`; `dev` mengarah ke instance E-Klaim uji terpisah; debug dilarang di prod | P0 | C-T7, EKL-R7 | EG-29 |
| EKL-FR-A3 | Konfigurasi admin: URL, kunci tulis-saja (terenkripsi), kode tarif, tanggal wajib RME, catatan rotasi + pengingat > 30 hari | P0 | C-A22, C-S08, EKL-R8 | EG-19 |
| EKL-FR-A4 | Audit 1 baris per panggilan tanpa isi sensitif | P0 | C-S07, EKL-R9 | EG-32 |
| EKL-FR-A5 | Status koneksi + uji panggilan baca dari halaman konfigurasi | P0 | C-A21 | EG-01 |
| EKL-FR-A6 | Antrean pengiriman, retry transport terbatas, circuit breaker, kunci per `noSep` | P0 | EKL-R4, R10 | EG-01 |

### Epik B — Klaim & data klaim

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-B1 | Daftar kandidat: kunjungan JKN ber-SEP terbit, selesai, belum diklaim; saring periode/unit/kesiapan | P0 | C-A01 | EG-27 |
| EKL-FR-B2 | Episode klaim: IGD yang lanjut rawat inap digabung ke klaim RI (tanggal masuk, tarif, koding) | P0 | C-D08, C-S02 | EG-12 |
| EKL-FR-B3 | Buat klaim idempoten; duplikat SEP milik episode sama diadopsi, lainnya diblokir dengan daftar duplikat | P0 | C-M01, C-A03, EKL-R12 | EG-03 |
| EKL-FR-B4 | Bangun `set_claim_data` dari DB: tanggal (jam dinding RS), cara masuk, jenis & kelas rawat, discharge status, DPJP, tanda vital, payor, kode tarif, NIK koder | P0 | C-M04, C-D02, C-D04, C-D05 | EG-11, EG-13 |
| EKL-FR-B5 | `tarif_rs` dari invoice Final episode lewat tabel pemetaan yang dapat diatur; blokir bila jumlah ≠ total bruto atau ada baris tanpa tarif | P0 | C-D03 | EG-08 |
| EKL-FR-B6 | Kelas hak, titipan, naik kelas (kelas, hari, pembayar, persen tambahan), hari ICU dari alokasi bed; validasi lokal `E2013/E2032/E2062/E2065` | P0 | C-D06 | EG-09, EG-10 |
| EKL-FR-B7 | Data klinis khusus: berat lahir, APGAR, persalinan, kantong darah, dializer sekali pakai, alteplase, ventilator, ADL | P1 | C-D02 | EG-10, EG-14, EG-15, EG-17, EG-18 |
| EKL-FR-B8 | Deteksi basi (invoice dibuka ulang, diagnosa/tindakan berubah, kunjungan reopen) → klaim ditandai, final diblokir sampai data dikirim ulang | P0 | C-SM, C-A05, C-S05 | EG-24 |
| EKL-FR-B9 | Perubahan identitas pasien sesudah klaim dibuat dikirim lewat `update_patient` | P1 | C-M02 | — |

### Epik C — Koding

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-C1 | Ruang kerja koding iDRG: saran dari diagnosa klinis (Utama dulu) + prosedur; pencarian ICD-10-IM/ICD-9-CM-IM lewat E-Klaim dengan cache; diagnosa klinis tidak diubah | P0 | C-D07, C-M28, C-M29, C-A06, C-A19 | EG-04, EG-05 |
| EKL-FR-C2 | Prosedur dengan jumlah (`+N`) dan kode berulang untuk setting berbeda; urutan diagnosa menentukan diagnosa utama | P0 | C-T5, C-S03 | EG-06 |
| EKL-FR-C3 | Pra-cek ungroupable lokal (kelamin, umur, kode pelengkap jantung/katarak/rehab/kemo/radioterapi) sebagai peringatan sebelum grouping; aturan disimpan sebagai data | P1 | C-E2 | EG-26 |
| EKL-FR-C4 | Pasca-import INA-CBG: tandai kode IM tak berlaku, koder mengganti dengan kode INA-CBG (pencarian `search_diagnosis`/`search_procedures`) | P0 | C-M13–C-M15, C-A10 | EG-04 |
| EKL-FR-C5 | Diagnosa TB A15–A19 meminta No. Register SITB → `sitb_validate`; bisa dibatalkan | P0 | C-M33, C-M34, C-A20 | EG-16 |
| EKL-FR-C6 | Jejak koder: siapa menyimpan kode apa dan kapan; NIK koder diambil server dari akun login | P0 | C-S03, C-S07 | EG-07 |
| EKL-FR-C7 | Saran kode berbasis AI dari resume & CPPT, selalu dikonfirmasi koder | P2 | — | — |

### Epik D — Grouping & finalisasi

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-D1 | Grouping iDRG stage 1; bila ada `topup_options`, koder memilih (atau menolak semua) → stage 2 | P0 | C-M09, C-M10, C-A07 | — |
| EKL-FR-D2 | Final dan re-edit iDRG; final diblokir bila hasil berawalan `36` | P0 | C-M11, C-M12, C-A08 | — |
| EKL-FR-D3 | Import ke INA-CBG, grouping stage 1, special CMG stage 2, final, re-edit; final diblokir bila CBG berawalan `X` | P0 | C-M13–C-M19, C-A09–C-A11 | — |
| EKL-FR-D4 | Setiap hasil grouping disimpan append-only (kode, cost weight, tarif, versi logika); layar menampilkan hasil iDRG dan INA-CBG berdampingan (keduanya resmi dari E-Klaim) | P0 | C-S04 | EG-02 |
| EKL-FR-D5 | Selisih tarif RS (bruto) vs tarif INA-CBG per klaim, ditampilkan sebelum final | P1 | C-S04, C-S05 | — |

### Epik E — Final, kirim, cetak

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-E1 | Final klaim oleh verifikator dengan gerbang kepatuhan (Epik F) dicek di Service | P0 | C-M20, C-A12, EKL-R14 | — |
| EKL-FR-E2 | Re-edit klaim sebelum terkirim; sesudah terkirim ikuti status E-Klaim (`E2039`) | P0 | C-M21 | — |
| EKL-FR-E3 | Kirim individual lewat antrean; tampilkan status kirim ke pusat data Kemenkes & BPJS; `E2029` diulang otomatis | P0 | C-M23, C-A13 | — |
| EKL-FR-E4 | Kirim kolektif per rentang tanggal pulang/grouping dan jenis rawat | P1 | C-M22, C-A14 | — |
| EKL-FR-E5 | Cetak klaim (`claim_print`) dan simpan hash PDF; setiap unduhan tercatat di log akses rekam medis | P0 | C-M27, C-A17, C-S09 | EG-32 |
| EKL-FR-E6 | Hapus klaim belum diproses dengan alasan wajib | P1 | C-M26, C-A18 | — |
| EKL-FR-E7 | Status kunjungan menjadi `Claimed` saat terkirim; reopen kunjungan yang sudah diklaim memberi peringatan keras | P1 | C-S01 | EG-25 |

### Epik F — Gerbang kepatuhan "No RME, No Claim"

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-F1 | Ringkasan kesiapan per klaim (daftar syarat, status, tautan ke tempat memperbaiki) dipakai worklist, detail, dan Service | P0 | C-A01, C-A04 | — |
| EKL-FR-F2 | Gerbang dasar (selalu memblokir): SEP Terbit · kunjungan selesai & terkunci · invoice episode Final · tanggal lahir & kelamin pasien ada · NIK koder terdaftar · SITB untuk TB | P0 | EKL-R14 | EG-13, EG-16 |
| EKL-FR-F3 | Gerbang SEB per **bulan layanan** (konfigurasi, bawaan `2027-06`): resume medik/ringkasan pulang ber-TTE tersertifikasi (E2) · NIK pasien & penanda tangan tervalidasi Dukcapil (E3) · Encounter episode terkirim ke SATUSEHAT (E1). Sebelum tanggal wajib: peringatan saja | P0 | C-S08, EKL-R14 | EG-20, EG-21 |
| EKL-FR-F4 | Berkas klaim digital: daftar dokumen dari RME (resume, hasil penunjang, laporan operasi bila ada) + PDF `claim_print`, dengan status TTE | P1 | C-S09 | EG-22 |
| EKL-FR-F5 | Pencatatan pengecualian PDF (gangguan sistem, dokumen belum di RME, jaringan berbukti surat, DBTFMS) per klaim dengan bukti | P1 | C-S09 | EG-22 |

### Epik G — Monitoring & tindak lanjut

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-G1 | Status BPJS per klaim: via `get_claim_status` bila cons-id terpasang di E-Klaim, selain itu input manual; riwayat tersimpan | P0 (manual) · P1 (WS) | C-M25, C-A15, C-S06 | EG-23 |
| EKL-FR-G2 | Daftar pending dengan catatan verifikator, penanggung jawab, dan tenggat tindak lanjut | P1 | C-S06 | EG-23 |
| EKL-FR-G3 | Dispute klaim (mengganti modul "Banding" mock) | P2 | C-S06 | EG-02 |
| EKL-FR-G4 | Monitor SEP terbit belum diklaim + hitung mundur tenggat pengajuan & kedaluwarsa | P0 | C-A01 | EG-27 |
| EKL-FR-G5 | Audit pra-kirim: readmisi < 30 hari diagnosa serupa, kunjungan RJ berulang hari sama, LOS ekstrem, tarif RS jauh di bawah/atas INA-CBG | P1 | C-S04 | — |

### Epik H — Sinkronisasi dua arah

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-H1 | Tarik `get_claim_data` (+ get koding) saat detail dibuka bila data lama, setelah galat tahap, dan atas permintaan; perbedaan dengan cermin EHIS ditampilkan dan diadopsi | P0 | C-M24, C-M06, C-M08, C-A16, EKL-R11 | — |
| EKL-FR-H2 | Kebijakan penulis tunggal: koding dilakukan di EHIS; aplikasi E-Klaim dipakai baca/darurat (keputusan Q-E3, dimasukkan ke SOP) | P0 | EKL-R11 | — |

### Epik I — Laporan & rekonsiliasi

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-I1 | Beranda: klaim per tahap, waktu pulang → kirim, galat terbanyak, pending rate | P1 | C-S01, C-S07 | — |
| EKL-FR-I2 | Rekonsiliasi pembayaran BPJS (mengganti mock EK7) | P2 | — | EG-28 |
| EKL-FR-I3 | Analitik iDRG vs INA-CBG dari `grouping_run` nyata (mengganti comparator estimasi) | P2 | C-S04 | EG-02 |

### Epik J — Keamanan & akses

| ID | Kebutuhan | Prio | Kontrak | Gap |
|---|---|---|---|---|
| EKL-FR-J1 | RBAC `eklaim.*` + peran Koder, Verifikator internal, Tim klaim; gerbang modul pindah dari `billing.klaim` | P0 | C-A* | EG-07 |
| EKL-FR-J2 | Detail klaim, cetak, dan berkas = akses rekam medis → tercatat `auth.akses_rekam_medis` | P0 | C-A04, C-A17 | EG-32 |
| EKL-FR-J3 | DTO tanpa NIK/nomor kartu mentah (masker); audit pakai hash | P0 | EKL-R9 | — |

---

## 11. Kebutuhan non-fungsional

| ID | Kebutuhan |
|---|---|
| EKL-NFR-1 | Panggilan E-Klaim baca p95 < 2 dtk, grouping p95 < 8 dtk di LAN; timeout 15 dtk |
| EKL-NFR-2 | E-Klaim mati tidak mengganggu layanan klinis dan billing; klaim tertahan di antrean dan terlihat di UI |
| EKL-NFR-3 | Satu panggilan tulis per klaim pada satu waktu; dua koder di klaim sama → yang kedua mendapat pesan "sedang diproses oleh …" |
| EKL-NFR-4 | Nominal disimpan sebagai rupiah bulat (Int/BigInt), tanpa float |
| EKL-NFR-5 | Waktu ke E-Klaim = jam dinding RS (`RS_TIMEZONE`) |
| EKL-NFR-6 | Audit 5 tahun; riwayat grouping & status tidak pernah dihapus |
| EKL-NFR-7 | Kompatibilitas versi: nama method & skema respons di satu tempat; uji kontrak diulang tiap rilis E-Klaim (changelog dipantau) |
| EKL-NFR-8 | Verifikasi lokal ringan (laptop RAM terbatas): unit test builder & kripto saja; uji integrasi di instance E-Klaim uji dan CI |
| EKL-NFR-9 | Antarmuka penuh papan ketik pada worklist & koding; teks Bahasa Indonesia; komponen shadcn bertahap ([ENGINEERING-RULES §4](ENGINEERING-RULES.md)) |

---

## 12. Kriteria penerimaan

1. Di instance E-Klaim uji: **satu klaim RI** (dengan IGD pra-admisi, naik kelas, hari ICU) dan **satu klaim RJ**
   melewati seluruh alur dari EHIS sampai `send_claim_individual` tanpa menyentuh aplikasi E-Klaim.
2. Hasil DRG iDRG dan CBG INA-CBG serta tarifnya **identik** dengan hasil entri manual kasus yang sama di
   aplikasi E-Klaim.
3. Σ `tarif_rs` = total bruto invoice episode; baris tak terpetakan memblokir dengan daftar barisnya.
4. Galat `E2003`, `E2006`, `E2013`, `E2066`, `E2101`, dan hasil `36…` menghasilkan pesan dan tindakan yang
   benar sesuai [C-E1](EKLAIM-WS-CONTRACTS.md#c-e1--klasifikasi-kode-galat).
5. Klaim yang disunting di aplikasi E-Klaim ditarik kembali dan cermin EHIS sama dengan `get_claim_data`.
6. Dengan tanggal wajib diset ke bulan berjalan, klaim tanpa resume ber-TTE atau Encounter terkirim **tidak bisa**
   final (diuji di Service, bukan hanya UI).
7. Tidak ada kunci, NIK, atau nomor kartu mentah di log aplikasi, respons API, maupun bundle browser.

---

## 13. Rencana bertahap

Selaras milestone [PRD-KEPATUHAN §10](PRD-KEPATUHAN-REGULASI-2027.md#10-milestone).

| Tahap | Waktu | Isi | Kebutuhan | Selesai bila |
|---|---|---|---|---|
| EK-M0 Persiapan | Des 2026 | Jawab Q-E1–Q-E13; siapkan VM E-Klaim uji + kunci; daftarkan NIK koder; koreksi dokumen lama | — | Instance uji hidup, panggilan `search_diagnosis` dari skrip berhasil |
| EK-M1 Fondasi & data | Jan 2027 | Konektor, konfigurasi, audit, schema `eklaim`, kandidat, episode, buat klaim, `set_claim_data`, pemetaan `tarif_rs` | A1–A6, B1–B6, B8, J1–J3 | Klaim uji tercipta dengan data lengkap |
| EK-M2 Koding & grouping | Feb–Mar 2027 | Ruang kerja koding, iDRG → INA-CBG, top-up/special CMG, SITB, sinkron tarik | C1, C2, C4–C6, D1–D4, H1, H2 | Kriteria 2 lolos untuk 20 kasus nyata (data uji) |
| EK-M3 Final, kirim, gerbang | Apr–Mei 2027 | Final + gerbang, kirim individual, cetak, status manual, monitor SEP; **uji paralel** dengan proses lama | E1–E3, E5, F1–F3, G1, G4 | Seluruh kriteria §12 lolos |
| EK-M4 Go-live | 1 Jun 2027 (dokumen) · awal Jul 2027 (klaim) | Klaim bulan layanan Juni 2027 lewat EHIS | — | 100% klaim JKN Juni 2027 dari EHIS |
| EK-M5 Lanjutan | Jul 2027+ | Data klinis khusus, pra-cek, kolektif, pending/dispute, berkas digital, laporan | B7, B9, C3, D5, E4, E6, E7, F4, F5, G2, G3, G5, I1–I3 | — |

Ketergantungan keras: EK-M3 butuh epik **E1** (Encounter SATUSEHAT), **E2** (TTE), dan **E3** (NIK) dari
PRD-KEPATUHAN untuk menyalakan gerbang F3. Tanpa itu, gerbang tetap mode peringatan dan RS memakai pengecualian.

---

## 14. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Perubahan versi E-Klaim (method/field baru, seperti stage 2 April 2026) | Konektor rusak setelah update RS | Nama method & skema di satu tempat; pantau changelog; uji kontrak tiap update; mode baca tetap jalan |
| Tidak ada instance uji | Uji langsung ke E-Klaim produksi → klaim nyata tercipta | EKL-R7: VM uji wajib sebelum kode tulis |
| Koder tetap bekerja di aplikasi E-Klaim | Cermin EHIS usang, audit bolong | Sinkron tarik (H1) + SOP penulis tunggal (H2) |
| Tarif iDRG mulai berlaku saat proyek berjalan | Dasar bayar bergeser | Hasil iDRG & INA-CBG sama-sama disimpan sejak awal; tidak ada logika tarif di EHIS |
| Pemetaan `tarif_rs` keliru | Tarif RS salah di klaim, analitik margin salah | Tabel pemetaan diaudit casemix + keuangan; validasi jumlah wajib |
| Kredensial TTE/SATUSEHAT/Dukcapil terlambat | Gerbang F3 tidak bisa memblokir | Gerbang per bulan layanan dapat diatur; pencatatan pengecualian (F5) |
| Kunci bocor | Klaim bisa dipalsukan dari jaringan RS | Kunci terenkripsi, tulis-saja, rotasi bulanan, jaringan dibatasi |

---

## 15. Pertanyaan terbuka

| ID | Pertanyaan | Mempengaruhi |
|---|---|---|
| Q-E1 | Versi & build E-Klaim terpasang di RS? Bisa disediakan VM E-Klaim uji terpisah (Windows) beserta kuncinya? | Semua; EKL-R7 |
| Q-E2 | Kebijakan casemix: layanan IGD sebelum rawat inap digabung ke klaim RI? SEP IGD sempat terbit atau tidak? | B2, C-D08 |
| Q-E3 | Koder bersedia bekerja penuh di EHIS, atau tetap di aplikasi E-Klaim (EHIS hanya kirim data + tarik hasil)? | H2, urutan EK-M2 |
| Q-E4 | Kode tarif RS (`AP`/`AS`/`BP`/`BS`/`CP`/`CS`/`DP`/`DS`/khusus) dan kelas RS yang terdaftar | B4, EG-19 |
| Q-E5 | Pemetaan `tarif_rs`: Administrasi, Anestesi, jasa dokter, penunjang bedside masuk kategori apa? Tarif bruto atau neto diskon? | B5, C-D03 |
| Q-E6 | Pola kirim: individual harian atau kolektif bulanan? **Dijawab 2026-12-07:** keduanya. Kolektif bulanan = pola utama (per bulan layanan × RI/RJ); kirim individual harian tetap tersedia. Keduanya lewat antrean yang sama (EG-33) | E3, E4 |
| Q-E14 | Casemix: apakah hari di HCU ikut `icu_los`/`icu_indikator`? Apakah rawat ICU kurang dari satu malam dihitung 1 hari ICU? Usulan bawaan (2026-12-07): HCU tidak dihitung ICU (KMK 834/2010: HCU unit tersendiri), bisa diubah per ruangan; ruang ICU yang ditempati tanpa melewati tengah malam tetap dihitung 1 hari, diambil dari jatah hari ruangan lain agar total = LOS (EG-10). **Diterapkan 2026-12-07** sebagai bawaan: HCU = sakelar RS di Konfigurasi E-Klaim (bukan per ruangan), ICU < semalam = 1 hari — konfirmasi casemix tetap diperlukan | B6, EG-10 |
| Q-E7 | Cons-id BPJS sudah diisi di setup E-Klaim (agar `get_claim_status` jalan)? | G1 |
| Q-E8 | Catatan pending/dispute verifikator saat ini dibaca dari mana (Vedika, surat, aplikasi lain)? | G2, G3 |
| Q-E9 | Tekanan darah yang dikirim: saat masuk atau terakhir sebelum pulang? | B4 |
| Q-E10 | Apakah RS melayani hemodialisis, transfusi, persalinan, ICU ventilator, rehabilitasi medik? (menentukan urutan B7) | B7 |
| Q-E11 | Siapa penanda tangan berkas klaim selain DPJP (mis. koder/verifikator) dan apakah butuh TTE? | F3, F4 |
| Q-E12 | Apakah RS memiliki/berhak memakai tabel ICD-10-IM/ICD-9-CM-IM offline, atau cukup pencarian lewat E-Klaim? | C1, EG-04 |
| Q-E13 | Tenggat pengajuan & kedaluwarsa klaim yang dipakai kantor cabang BPJS setempat | G4 |

---

## 16. Sumber

**Primer / resmi**

- Manual Web Service E-Klaim 5.10.7 (Kemenkes, PDF dari pengguna) dan mirror dokumentasi 5.10.x:
  [katalog & changelog](https://eklaim-manual-ws.netlify.app/e-klaim-doc/manual-webservice) ·
  [grouping iDRG stage 2](https://eklaim-manual-ws.netlify.app/e-klaim-doc/manual-webservice/katalog-method/grouping-idrg-stage2) ·
  [enkripsi](https://eklaim-manual-ws.netlify.app/e-klaim-doc/manual-webservice/enkripsi)
- [Kemenkes: penguatan tata kelola klaim JKN melalui RME–SATUSEHAT (31 Jul 2026)](https://keslan.kemkes.go.id/read/4087/kemenkes-perkuat-tata-kelola-klaim-jkn-melalui-integrasi-rekam-medis-elektronik-dengan-satusehat)
- [Kemenkes: SIMGOS versi 2](https://keslan.kemkes.go.id/read/3265/perkuat-transformasi-digital-kesehatan-kemenkes-gelar-pertemuan-koordinasi-dan-pendampingan-simgos-versi-2)
- [Kemenkes: uji coba reformasi JKN di Bandung](http://www.kemkes.go.id/id/-bandung-jadi-lokasi-uji-coba-reformasi-jkn-rujukan-pasien-bakal-lebih-cepat-tanpa-batasan-kelas)
- [SITB Kemenkes](https://sitb.kemkes.go.id/about) · [WHO: penguatan surveilans TB Indonesia](https://www.who.int/indonesia/id/news/detail/01-07-2025-strengthening-tb-surveillance-to-accelerate-indonesia-s-path-to-elimination)

**Berita**

- [Tempo: BPJS percepat klaim elektronik terintegrasi SATUSEHAT](https://www.tempo.co/info-tempo/bpjs-kesehatan-percepat-implementasi-klaim-elektronik-terintegrasi-satusehat-2279376)
- [Bisnis: mulai 2027 RS tanpa RME tak bisa klaim](https://finansial.bisnis.com/read/20261120/215/2022982/mulai-2027-rumah-sakit-tanpa-rekam-medis-elektronik-tak-bisa-klaim-bpjs-kesehatan) ·
  [Bisnis: Agustus 2026 RS didorong klaim elektronik](https://finansial.bisnis.com/read/20260731/215/1992660/cegah-fraud-mulai-agustus-2026-rs-didorong-terapkan-klaim-elektronik)
- [GovInsider: integrasi data bantu deteksi fraud](https://govinsider.asia/indo-id/article/integrasi-data-kesehatan-bantu-bpjs-kesehatan-deteksi-potensi-fraud)
- [Antara: uji coba sistem layanan-pembiayaan JKN](https://www.antaranews.com/berita/5758504/kemenkes-uji-coba-sistem-layanan-pembiayaan-jkn-sesuai-spesialisasi)

**Sekunder / vendor (bisa bias: menjual produk audit klaim & TTE)**

- [MedMinutes: klaim elektronik JKN dari RME](https://medminutes.io/klaim-elektronik-jkn/) ·
  [daftar periksa kesiapan](https://medminutes.io/panduan/checklist-klaim-elektronik-jkn/) ·
  [panduan iDRG](https://medminutes.io/idrg/) · [E-Klaim & klaim tertahan](https://medminutes.io/eklaim/)
- [Legawa: SEB RME–SATUSEHAT & kredensialing FKRTL](https://legawa.com/2026/10/07/rme-terintegrasi-satusehat-kredensialing-fkrtl/)
- [PERSI: RS Sari Asih Bintaro — AI untuk koding iDRG](https://www.persi.or.id/wp-content/uploads/2025/10/RS-Sari-Asih-Bintaro-AI-Kecepatan-dan-Konsistensi-Koding-INA-Grouper-iDRG.pdf)
- Pustaka pembungkus WS publik: [purnama97/inacbgs-bridging](https://packagist.org/packages/purnama97/inacbgs-bridging) ·
  [halim/laravel-eklaim-api](https://packagist.org/packages/halim/laravel-eklaim-api)
- [Tinjauan literatur bridging SIMRS–e-Klaim (2026)](https://journal.ilmudata.co.id/index.php/RIGGS/article/download/10480/7753)
