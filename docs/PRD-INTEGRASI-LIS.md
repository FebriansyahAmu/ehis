# PRD — Integrasi LIS Laboratorium (kandidat: OpenELIS Global)

| | |
|---|---|
| **Status** | Draf, belum ada kode |
| **Versi** | 0.1 · 22 Desember 2026 |
| **Pemilik produk** | _(isi)_ |
| **Pemilik klinis** | _(isi: dokter penanggung jawab laboratorium / Sp.PK)_ |
| **Pemilik teknis** | Tim pengembang EHIS |
| **Kandidat LIS** | OpenELIS Global **3.3.0** (rilis 20 Oktober 2026, lisensi MPL-2.0) |
| **Dasar temuan** | Kode sumber OpenELIS 3.3.0 dan kode EHIS dibaca langsung. **OpenELIS belum pernah dipasang atau diuji.** Butir yang masih harus dibuktikan ditandai **[verifikasi]** dan dikumpulkan di [§14](#14-uji-kelayakan-sebelum-membangun) |
| **Dokumen terkait** | [FHIR-RULES](FHIR-RULES.md) · [FHIR-GAP](FHIR-GAP.md) · [SECURITY-GAP](SECURITY-GAP.md) · [PRD-KEPATUHAN-REGULASI-2027](PRD-KEPATUHAN-REGULASI-2027.md) · [ENGINEERING-RULES](ENGINEERING-RULES.md) |

---

## 1. Ringkasan

LIS (Laboratory Information System) adalah **perangkat lunak** yang mengatur kerja laboratorium: menerima sampel,
mengirim daftar kerja ke alat, menerima hasil dari alat, lalu memvalidasinya. Hari ini EHIS sudah menangani order dan
hasil, tetapi **setiap angka hasil diketik tangan**. Integrasi LIS menghapus pengetikan itu.

**Usulan:**

1. **EHIS tetap tempat order dibuat dan hasil dibaca klinisi.** OpenELIS mengurus kerja di dalam laboratorium dan
   sambungan ke alat. EHIS tetap satu-satunya pengirim data lab ke SATUSEHAT dan satu-satunya sumber tagihan.
2. **Pertukaran data lewat server FHIR perantara** ("kotak pos lab"), bukan sambungan langsung. OpenELIS memang
   dirancang untuk *mengambil* order baru dari server FHIR. API langsungnya hanya bisa mengolah order yang sudah diterima lab,
   dan dipakai sebagai pelengkap untuk membatalkan tes dan rekonsiliasi.
3. **EHIS memakai lapisan adaptor netral.** Bila RS akhirnya memilih LIS lain, yang diganti hanya adaptornya.
4. **Mulai dari uji kelayakan kecil**, bukan langsung membangun. Ada tiga hal yang bisa membatalkan pilihan
   OpenELIS dan ketiganya murah untuk diuji lebih dulu ([§14](#14-uji-kelayakan-sebelum-membangun)).

**Yang harus dibereskan lebih dulu, apa pun hasil uji kelayakannya:**

- **Kode LOINC masih kosong** di seluruh Katalog Lab (0 dari 38 tes, 0 dari 88 parameter). OpenELIS mengenali
  pemeriksaan **hanya** lewat LOINC, jadi tanpa ini tidak ada satu order pun yang diterima.
- **EHIS belum bisa menerima hasil sebagian, hasil koreksi, dan penolakan sampel.** Ketiganya kejadian harian di LIS.

**Keputusan yang diminta sekarang:** jawaban Q1–Q4 di [§16](#16-pertanyaan-terbuka) dan persetujuan untuk menjalankan
Tahap 0 dan Tahap 1.

---

## 2. Latar belakang dan masalah

| # | Masalah hari ini | Akibat |
|---|---|---|
| M1 | Analis membaca hasil di layar alat lalu mengetiknya ke EHIS | Risiko salah ketik dan tertukar pasien; waktu analis habis untuk menyalin |
| M2 | Sampel tidak punya nomor atau barcode dari EHIS | Pencocokan sampel dengan pasien bergantung pada tulisan di tabung |
| M3 | Hasil satu order harus lengkap dalam sekali simpan | Hasil cepat (mis. darah rutin) menunggu hasil lambat (mis. kultur) |
| M4 | Penolakan sampel tidak tercatat di sistem | Ruangan tidak tahu sampel harus diambil ulang; mutu pra-analitik tidak terukur |
| M5 | Hasil yang sudah divalidasi tidak bisa dikoreksi | Koreksi dilakukan di luar sistem, tanpa jejak |
| M6 | QC alat di EHIS masih data contoh | Tidak ada bukti QC yang nyata untuk akreditasi |

LIS menyelesaikan M1, M2, dan M6. M3, M4, dan M5 adalah kekurangan **EHIS sendiri** dan tetap berguna diperbaiki
walaupun RS batal memakai LIS.

---

## 3. Tujuan

### 3.1 Tujuan

- **G1** Hasil dari alat sampai ke rekam medis tanpa diketik ulang.
- **G2** Setiap sampel teridentifikasi dengan nomor unik dari order sampai hasil.
- **G3** Klinisi melihat hasil per pemeriksaan begitu tervalidasi, beserta koreksi dan penolakan sampelnya.
- **G4** Laboratorium tetap bisa bekerja ketika LIS atau jaringan mati.
- **G5** LIS dapat diganti tanpa mengubah layar klinis EHIS.

### 3.2 Bukan tujuan

- Mengganti modul Laboratorium EHIS. Entry hasil manual tetap ada sebagai jalur cadangan.
- Menulis driver alat di EHIS. Sambungan ke alat adalah urusan LIS.
- Memindahkan tagihan, SATUSEHAT, atau data induk pasien ke OpenELIS.
- Patologi anatomi, bank darah, dan mikrobiologi lengkap (kultur bertahap, antibiogram) pada rilis pertama.
- Integrasi radiologi (RIS/PACS). Itu jalur terpisah lewat ACSN dan DICOM.

### 3.3 Ukuran keberhasilan

Angka awal diukur selama dua minggu sebelum uji coba. Target di bawah adalah usulan untuk disepakati bersama laboratorium.

| Ukuran | Target usulan |
|---|---|
| Hasil dari alat tersambung yang masuk tanpa diketik | ≥ 95% |
| Hasil yang masuk ke pasien atau pemeriksaan yang salah | **0** |
| Order diterima LIS dalam 5 menit sejak dikirim | ≥ 99% |
| Hasil final tampil di EHIS dalam 5 menit sejak final di LIS | ≥ 99% |
| Order "menggantung" > 30 menit tanpa peringatan | 0 |
| Waktu order → hasil dirilis (median) | Turun dari angka awal |

---

## 4. Standar dan regulasi

| Acuan | Yang relevan |
|---|---|
| **IHE Laboratory Testing Workflow (LTW)** | Pembagian peran: pemesan order (EHIS), pelaksana order (LIS), pengelola alat. Mencakup sampel bernomor dari pemesan, tes tambahan dari lab, dan penolakan sampel beserta alasannya |
| **ISO 15189:2022** | Pelaporan nilai kritis dan pencatatannya; hasil revisi harus bertanda revisi, berisi alasan, waktu, dan petugas; seleksi/rilis otomatis harus punya kriteria tervalidasi dan bisa dihentikan; **sistem informasi beserta antarmukanya diverifikasi sebelum dipakai**; rencana kerja saat sistem mati. _Dibaca dari draf publik ISO/DIS 15189:2021; nomor klausul final **[verifikasi]**_ |
| **SATUSEHAT** | Hasil lab wajib ber-LOINC. Pengisian LOINC untuk LIS sekaligus menutup [FG-52](FHIR-GAP.md) |
| **UU PDP** | Data minimal: LIS cukup menerima No. RM, nama, tanggal lahir, jenis kelamin. **NIK tidak dikirim** |
| **OWASP ASVS 5.0 L2** | Berlaku untuk konektor sesuai [ENGINEERING-RULES](ENGINEERING-RULES.md) |

---

## 5. Kandidat LIS

### 5.1 Mengapa OpenELIS Global

| Kriteria | OpenELIS Global 3.3.0 |
|---|---|
| Lisensi | MPL-2.0, bebas biaya lisensi, kode bisa diaudit |
| Aktif dikembangkan | Ya, rilis terakhir Oktober 2026 |
| Standar data | FHIR R4, sejalan dengan mapper FHIR yang sudah dimiliki EHIS |
| Alur lab | Aksesi, barcode, daftar kerja, validasi bertingkat, nonkonformitas, QC |
| Sambungan alat | Lewat **OpenELIS Analyzer Bridge** (ASTM, HL7, RS232, file) dan plugin per alat |
| Teknologi | Java 21 / Spring, React, PostgreSQL, server FHIR HAPI, Docker. Panduan resmi memakai Ubuntu Server 22.04 |

**Yang perlu diterima bila memilihnya:** tidak ada vendor lokal yang ditelepon saat rusak, sehingga RS perlu orang yang
merawat server Linux/Docker. Ketersediaan bahasa Indonesia **[verifikasi]**. Kebutuhan server **[verifikasi]**.

### 5.2 Alat yang didukung

Tersedia di Analyzer Bridge: Cepheid GeneXpert, Hain FluoroCycler XT, KH Medical RADIONE RP033, Mindray BC-5380,
Thermo QuantStudio.
Tersedia di repo plugin lama: Sysmex (XN-L, XP, XN-1000, XT, KX-21), Mindray, Cobas C111 dan Integra 400, Abbott Architect,
Horiba, Stago STart4, serta plugin umum ASTM/HL7/file.

> Kecocokan plugin lama dengan versi 3.3.0 belum dibuktikan **[verifikasi]**. Daftar merek dan tipe alat RS (Q2) menentukan
> apakah OpenELIS layak. Merek alat yang tampil di layar QC EHIS hanya data contoh, bukan daftar alat RS.

### 5.3 Pembanding

| Pilihan | Cara integrasi | Kapan lebih tepat |
|---|---|---|
| **OpenELIS Global** | FHIR R4 | RS belum punya LIS dan punya tenaga TI yang merawat server |
| **LIS lokal** (ADAMLIS, LICA, Softmedix, MedQLab) | REST/JSON masing-masing vendor | RS sudah memakainya, atau alat datang sepaket kontrak KSO dengan LIS vendor |
| **SENAITE** | REST; lebih ke laboratorium umum/industri | Kebutuhan LIMS non-klinis |
| **Middleware saja, tanpa LIS** | HL7/ASTM → EHIS | Hanya 1–2 alat. Aturan validasi dan QC harus dibangun sendiri di EHIS |

**Bila RS sudah punya LIS berjalan (Q1), integrasikan yang ada; jangan memasang OpenELIS.** Kebutuhan di
[§9](#9-kebutuhan-fungsional) tetap berlaku, yang berubah hanya adaptornya.

---

## 6. Cara kerja OpenELIS yang menentukan rancangan

Temuan dari kode sumber 3.3.0. Bagian ini alasan di balik keputusan §7 dan §8.

| # | Perilaku OpenELIS | Akibat untuk EHIS |
|---|---|---|
| **O1** | Order **diambil**, bukan dikirim. Tiap 2 menit (bawaan) OpenELIS mencari `Task` berstatus `requested` di server FHIR yang ditunjuk | Perlu server FHIR yang bisa dibaca OpenELIS |
| **O1b** | OpenELIS juga punya API FHIR sendiri (`/OpenELIS-Global/fhir`, Basic auth). Membuat `ServiceRequest` di sana **mensyaratkan `Specimen` yang sudah punya nomor aksesi** | Tidak bisa dipakai untuk order baru. Bisa untuk **menambah tes** pada sampel yang sudah diaksesi, membatalkan, dan membaca hasil |
| **O2** | Pemeriksaan dikenali **hanya dari LOINC** di `ServiceRequest.code`. LOINC tak dikenal → order masuk sebagai nonkonform | LOINC wajib terisi dan sama di kedua sistem |
| **O3** | Satu LOINC yang cocok dengan beberapa jenis sampel, tanpa `Specimen` → order menunggu dipilih petugas | EHIS selalu menyertakan `Specimen` |
| **O4** | Nomor order = `identifier` pertama pada `ServiceRequest`. Nomor yang sudah ada → ditolak sebagai duplikat. Layar penerimaan memuat **satu** `ServiceRequest` per nomor | Cara mengirim order berisi beberapa tes **belum pasti** → uji SP-1 |
| **O5** | `Task` menjadi `accepted` bila **minimal satu** tes diterima | Tes yang gagal tidak kelihatan dari status `Task`; EHIS harus memeriksa per tes |
| **O6** | **Pembatalan lewat `Task` tidak didukung**; hanya `Task` `requested` yang dibaca. Sesudah aksesi, satu tes bisa dibatalkan lewat `DELETE ServiceRequest` di API OpenELIS, dan perintah itu **tidak memeriksa apakah tes sudah final** | Tiga keadaan pembatalan yang berbeda (§8.2). EHIS wajib membaca status sebelum membatalkan |
| **O7** | Prioritas `urgent` dibaca sebagai **ROUTINE**. Yang dikenali: `routine`, `asap`, `stat` | EHIS memetakan Segera → `urgent` untuk SATUSEHAT; ke LIS harus `asap` |
| **O8** | Pasien wajib punya jenis kelamin, tanggal lahir, dan satu nomor pengenal | No. RM cukup |
| **O9** | Hasil dikirim **tanpa penanda abnormal** dan **tanpa nilai rujukan** | EHIS menghitung N/L/H/C dari Katalog Lab |
| **O10** | Satuan dikirim sebagai teks, tanpa kode UCUM | Satuan harus dipetakan dan dicek sama |
| **O11** | Hasil koreksi dikirim sebagai `final` dengan ID yang sama, **tanpa** tanda `corrected` | EHIS harus membandingkan nilai sendiri untuk mengenali koreksi |
| **O12** | Validator hanya berupa **nama teks**, tanpa nomor pengenal | Perlu pemetaan nama → pegawai bila validasi dilakukan di LIS |
| **O13** | Sampel ditolak → `ServiceRequest` `entered-in-error`, `Task` `rejected`, alasan sebagai catatan | Dipetakan ke status Ditolak di EHIS |
| **O14** | `ServiceRequest` yang sudah `completed` atau `revoked` dijaga agar tidak berubah lagi | Status hasil dibaca dari `DiagnosticReport` dan `Observation`, bukan dari `ServiceRequest` |
| **O15** | Pemberitahuan hasil (REST-hook) **tanpa token autentikasi** | Hook tidak boleh diarahkan langsung ke EHIS |

---

## 7. Arsitektur

### 7.1 Usulan: server FHIR perantara

```
  EHIS                      Server perantara              OpenELIS                 Alat
 (order, hasil,             (HAPI FHIR,                  (aksesi, daftar
  tagihan, SATUSEHAT)        "kotak pos lab")             kerja, validasi, QC)

  antrean kirim  ── PUT ──►  Task requested   ◄── ambil ──  tiap 2 menit
                             ServiceRequest
                             Patient, Specimen
                                                                 ◄── Analyzer Bridge ──►  ASTM / HL7
  penarik hasil  ◄─ baca ──  Task, DiagnosticReport ◄─ kirim ─  hasil
                             Observation
```

| Pilihan | Kelebihan | Kekurangan |
|---|---|---|
| **A. Server perantara (usulan)** | EHIS hanya memanggil keluar; EHIS dan LIS bisa mati bergantian tanpa kehilangan data; sesuai cara OpenELIS bekerja | Satu server tambahan yang harus dirawat dan diamankan |
| B. EHIS menjadi server FHIR | Tanpa server tambahan | EHIS membuka alamat masuk, padahal hook OpenELIS tanpa token (O15); harus menulis pencarian FHIR sendiri |
| C. EHIS memanggil API FHIR milik OpenELIS | Tanpa server tambahan; langsung mendapat jawaban | Tidak bisa membuat order baru (O1b); EHIS harus menunggu bila LIS mati |

**Usulan: A sebagai jalur utama, C sebagai pelengkap** untuk pembatalan sesudah aksesi dan rekonsiliasi harian. Keduanya
sambungan keluar dari EHIS.

Server perantara **bukan** server FHIR bawaan OpenELIS, supaya data internal LIS dan kotak pertukaran tidak bercampur.
Boleh berada di mesin yang sama untuk uji coba.

### 7.2 Pembagian tugas

| Urusan | Pemilik |
|---|---|
| Order, prioritas, catatan klinis, pembatalan sebelum diterima lab | EHIS |
| Identitas pasien | EHIS (LIS menyimpan salinan minimal) |
| Nomor order dan barcode sampel | EHIS (usulan, Q4) |
| Aksesi, daftar kerja, hasil alat, pengulangan, QC, reagen | OpenELIS |
| Validasi teknis (analis) | OpenELIS |
| Validasi klinis (Sp.PK) | EHIS pada uji coba; boleh pindah ke LIS setelah terbukti (Q3) |
| Penanda abnormal, nilai kritis, pelaporan nilai kritis | EHIS |
| Hasil di rekam medis, cetakan, tagihan, SATUSEHAT | EHIS |

### 7.3 Lapisan adaptor

Layar dan service Lab EHIS hanya mengenal kontrak internal `LisAdapter`, tidak pernah mengenal FHIR OpenELIS:

| Operasi | Arti |
|---|---|
| `kirimOrder` | Menaruh order di LIS |
| `batalkanItem` | Mengembalikan `berhasil`, `sudah_ada_hasil`, atau `perlu_manual` |
| `tarikPerubahan(sejak)` | Status dan hasil yang berubah sejak waktu tertentu |
| `ambilOrder(nomor)` | Keadaan satu order, untuk rekonsiliasi |
| `ujiKoneksi` | Dipakai layar konfigurasi |

`LIS_MODE = mati | mock | dev | prod`. Mode `mock` meniru LIS di dalam proses, sehingga pengembangan sehari-hari **tidak
memerlukan OpenELIS berjalan di laptop**. Pola yang dipakai ulang: konektor E-Klaim di
[src/lib/eklaim/server/](../src/lib/eklaim/server/) (mode, galat, sirkuit, tiruan) dan antreannya.

---

## 8. Alur kerja

### 8.1 Alur normal

1. Dokter membuat order di EHIS. Status **Menunggu**. Belum ada yang dikirim ke LIS.
2. Petugas lab menerima order dan sampel di EHIS (cek identitas dan kondisi sampel seperti sekarang), EHIS membuat nomor
   sampel dan mencetak barcode. Status **Diterima**.
3. EHIS menaruh order di server perantara.
4. OpenELIS mengambilnya; petugas memindai barcode untuk aksesi; alat bekerja.
5. Analis memvalidasi teknis di OpenELIS. Hasil final muncul di server perantara.
6. EHIS menarik hasil, memeriksa pasien dan pemetaan, menghitung penanda dan nilai kritis, lalu menyimpannya sebagai hasil
   menunggu validasi. Pemeriksaan lain dalam order yang sama boleh menyusul.
7. Sp.PK memvalidasi per pemeriksaan di EHIS. Hasil tampil ke klinisi, dikirim ke SATUSEHAT.

**Mengapa order baru dikirim setelah "Terima", bukan saat dibuat?** Pembatalan sesudah order diambil LIS rumit (O6). EHIS hari
ini sudah hanya mengizinkan pembatalan sebelum diterima, jadi titik ini membuat hampir semua pembatalan selesai tanpa
menyentuh LIS. Syaratnya, order rawat jalan juga harus mulai dari **Menunggu** (LG-05).

### 8.2 Alur khusus

| Kejadian | Perilaku |
|---|---|
| **Tes tidak dikenal LIS** | Item bertanda "Belum dipetakan" di monitor; item lain tetap jalan; hasil item itu dientri manual |
| **Sampel ditolak** | Item menjadi Ditolak beserta alasan; ruangan melihatnya di Daftar Order; tombol "Order ulang" menautkan order baru ke yang lama; item ditolak tidak ditagih |
| **Batal sesudah dikirim, `Task` masih `requested`** | EHIS mengubah `Task` menjadi `cancelled`, lalu **membaca ulang** untuk memastikan tidak keburu diambil |
| **Batal sesudah diambil, belum diaksesi** | Tidak ada jalan otomatis. Item "Menunggu pembatalan di LIS"; petugas lab menolaknya di OpenELIS |
| **Batal sesudah diaksesi** | EHIS membaca status tes. Belum ada hasil → batalkan lewat API. Sudah ada hasil → pembatalan ditolak, hasil tetap disimpan |
| **Hasil dikoreksi** | Versi baru dibuat; versi lama tetap ada; hasil bertanda **Direvisi**; perlu alasan dan validasi ulang; dokter pengirim diberi tahu; SATUSEHAT diperbarui |
| **Nilai kritis** | Langsung tampil di worklist sebagai kritis walau belum divalidasi, dengan alur pelaporan yang sudah ada |
| **Tes tambahan dari LIS** | Tahap awal: masuk ke "Perlu ditinjau", petugas menautkannya ke order baru. Tidak otomatis ditagih |
| **Hasil tanpa pasangan order** | Masuk "Perlu ditinjau". **Tidak pernah dicocokkan otomatis lewat nama pasien** |
| **LIS atau jaringan mati** | Order menumpuk di antrean dan terkirim sendiri saat pulih; entry manual terbuka; lihat [§10](#10-saat-lis-mati) |

---

## 9. Kebutuhan fungsional

Prioritas: **P0** wajib untuk uji coba · **P1** wajib sebelum dipakai penuh · **P2** menyusul.

### A. Persiapan di EHIS (berguna walau tanpa LIS)

| ID | Kebutuhan | Prioritas |
|---|---|---|
| LIS-FR-A1 | LOINC terisi untuk semua tes dan parameter yang akan dikirim, dengan saran dari daftar resmi `master.terminologi_lab`. Ditetapkan oleh penanggung jawab lab, bukan otomatis | P0 |
| LIS-FR-A2 | Nomor sampel unik per tabung, format usulan `L<YYMMDD><urut>` (pola sama dengan ACSN radiologi), dan cetak label barcode | P0 |
| LIS-FR-A3 | Status **per pemeriksaan**. Status order dihitung dari status pemeriksaannya | P0 |
| LIS-FR-A4 | Hasil sebagian: simpan dan validasi per pemeriksaan; klinisi melihat yang sudah tervalidasi beserta keterangan yang belum | P0 |
| LIS-FR-A5 | Tolak sampel dengan alasan terpilih, dan order ulang yang tertaut | P0 |
| LIS-FR-A6 | Koreksi hasil sesudah validasi: versi, alasan, petugas, waktu, tanda Direvisi di layar dan cetakan | P0 |
| LIS-FR-A7 | Order rawat jalan mulai dari Menunggu dan bisa dibatalkan sebelum diterima | P0 |
| LIS-FR-A8 | Checklist identitas dan kondisi sampel di langkah Penerimaan tersimpan di server | P1 |

### B. Mengirim order

| ID | Kebutuhan | Prioritas |
|---|---|---|
| LIS-FR-B1 | Order masuk antrean dalam transaksi yang sama dengan "Terima". Kegagalan LIS tidak pernah menggagalkan aksi petugas | P0 |
| LIS-FR-B2 | Pengiriman ulang otomatis dengan jeda bertahap dan **tidak pernah menghasilkan order ganda** (ID resource tetap) | P0 |
| LIS-FR-B3 | Pemeriksaan sebelum kirim: LOINC, sampel, jenis kelamin, tanggal lahir. Kekurangan dijelaskan per item | P0 |
| LIS-FR-B4 | Prioritas CITO → `stat`, Segera → `asap`, Rutin → `routine` | P0 |
| LIS-FR-B5 | Status terima diperiksa **per pemeriksaan**, tidak hanya dari `Task` (O5) | P0 |
| LIS-FR-B6 | Pembatalan sesuai §8.2 | P1 |

### C. Menerima hasil

| ID | Kebutuhan | Prioritas |
|---|---|---|
| LIS-FR-C1 | Semua kiriman masuk disimpan apa adanya (terenkripsi) sebelum diolah, sehingga bisa diolah ulang | P0 |
| LIS-FR-C2 | Pencocokan lewat ID order yang dibuat EHIS, **dan** No. RM harus sama. Salah satu tidak cocok → "Perlu ditinjau" | P0 |
| LIS-FR-C3 | Parameter dicocokkan lewat pemetaan; satuan berbeda → ditahan, kecuali ada faktor konversi yang disetujui | P0 |
| LIS-FR-C4 | Penanda N/L/H/C dihitung EHIS dari rujukan menurut umur dan jenis kelamin | P0 |
| LIS-FR-C5 | Kiriman yang sama diolah berkali-kali memberi hasil yang sama | P0 |
| LIS-FR-C6 | Hasil `preliminary` hanya tampil di Lab, tidak di rekam medis klinisi | P0 |
| LIS-FR-C7 | Nilai final yang berubah dikenali sebagai koreksi (O11) dan masuk alur LIS-FR-A6 | P0 |
| LIS-FR-C8 | Hasil dari LIS tidak menimpa hasil manual, dan sebaliknya. Bentrok → petugas memilih | P0 |
| LIS-FR-C9 | Sumber hasil terlihat (LIS atau manual), beserta alat bila tersedia | P1 |
| LIS-FR-C10 | Rilis otomatis tanpa validasi Sp.PK: **tidak dibuat** sampai ada kriteria tertulis yang disetujui dan bisa dimatikan | P2 |

### D. Pemetaan, monitor, konfigurasi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| LIS-FR-D1 | Layar pemetaan tes, parameter, dan satuan dengan status Siap / Kurang LOINC / Satuan beda | P0 |
| LIS-FR-D2 | Sakelar kirim **per pemeriksaan**, agar uji coba bisa dimulai dari satu alat | P0 |
| LIS-FR-D3 | Monitor: antrean, gagal, perlu ditinjau, order menggantung, waktu terakhir terhubung; ada tindakan kirim ulang dan olah ulang | P0 |
| LIS-FR-D4 | Layar konfigurasi: alamat, kunci (tulis saja), jeda tarik, uji koneksi | P0 |
| LIS-FR-D5 | Rekonsiliasi harian: order terkirim yang belum berhasil, dan hasil LIS yang belum ada di EHIS | P1 |
| LIS-FR-D6 | Lencana peringatan di landing Laboratorium saat LIS terputus | P1 |
| LIS-FR-D7 | QC dari LIS menggantikan data contoh di tab QC & manajemen | P2 |

---

## 10. Saat LIS mati

- Sesudah batas waktu tertentu tanpa koneksi (usulan 15 menit), landing Laboratorium menampilkan peringatan.
- Petugas membuka **entry manual per pemeriksaan**. Pemeriksaan itu ditandai "Dikerjakan manual".
- Saat LIS pulih, order tertunda terkirim otomatis, **kecuali** item yang sudah dikerjakan manual.
- Hasil LIS yang datang untuk item manual masuk "Perlu ditinjau" (LIS-FR-C8).
- Prosedur kertas dan latihannya disusun laboratorium dan dilatih minimal setahun sekali.

---

## 11. Kontrak data

### 11.1 Order: EHIS → server perantara

Dikirim sebagai satu `Bundle` transaksi. ID resource dibuat EHIS dan tetap, sehingga kirim ulang memperbarui, bukan menambah.

| Resource | Isi dari EHIS | Catatan |
|---|---|---|
| `Patient` | No. RM sebagai `externalId`, nama, tanggal lahir, jenis kelamin | Tanpa NIK, alamat, telepon. Aturan nama satu kata **[verifikasi]** |
| `Practitioner` | Dokter pengirim: ID pegawai dan nama | Dirujuk `Task.owner`, yang juga dipakai OpenELIS sebagai peminta |
| `Specimen` | Nomor sampel, jenis sampel | `LabTest.spesimenSnomed` sudah terisi 38/38, tetapi OpenELIS memakai singkatan jenis sampelnya sendiri → perlu pemetaan |
| `ServiceRequest` | `identifier` nomor order, `code` LOINC, `priority`, `requester`, `subject`, `specimen`, catatan klinis | Bentuk untuk order multi-tes menunggu **SP-1** |
| `Task` | `status=requested`, `intent=order`, `basedOn` → ServiceRequest, `for` → Patient, `owner` → Practitioner | Titik yang dipantau OpenELIS |

Pembuat resource yang sudah ada (`toFhirServiceRequest` di [diagnostic.ts](../src/lib/fhir/adapters/diagnostic.ts)) dijadikan acuan,
**tidak dipakai langsung**: identitas, referensi, dan prioritas untuk SATUSEHAT berbeda dari OpenELIS.

### 11.2 Status: OpenELIS → EHIS

| OpenELIS | `ServiceRequest` / laporan | Status item di EHIS |
|---|---|---|
| Order diambil | `Task` `accepted` | Diterima LIS |
| LOINC tak dikenal / data kurang | `Task` `rejected`, atau item tanpa pasangan | Belum dipetakan |
| Belum dikerjakan | `active` / `registered` | Diterima LIS |
| Lolos validasi teknis | `active` / `preliminary` | Dianalisa |
| Final | `completed` / `final` | Menunggu validasi |
| Ditolak teknis | `revoked` / `partial` | Dianalisa (diulang), dengan catatan |
| Ditolak validator klinis | `active` / `unknown` | Dianalisa (diulang), dengan catatan |
| Sampel ditolak | `entered-in-error` | Ditolak |
| Dibatalkan | `revoked` / `unknown` | Dibatalkan |

> Ditolak teknis dan dibatalkan sama-sama `revoked`. Pembedanya status laporan, tetapi `unknown`
> juga dipakai untuk keadaan lain → uji **SP-4**. Status yang tidak dikenali masuk "Perlu ditinjau", tidak ditebak.

### 11.3 Hasil: OpenELIS → EHIS

| OpenELIS | EHIS (`LabResultValue`) | Aturan |
|---|---|---|
| `Observation.code` LOINC | `labParameterId` | Lewat pemetaan, bukan nama |
| `valueQuantity` / `valueCodeableConcept` / `valueString` | `nilai` | Tanda `<` dan `>` tidak boleh hilang **[verifikasi]** |
| `unit` | `satuan` | Harus sama dengan master |
| _(tidak ada)_ | `nilaiMin/Max`, `rujukanStr`, `flag` | Dihitung EHIS |
| `issued` | Waktu final di LIS | Disimpan terpisah dari waktu validasi EHIS |
| `performer` | Nama validator LIS | Teks saja. **Tidak** mengisi validator EHIS |

---

## 12. Perubahan di EHIS

### 12.1 Kondisi sekarang

| ID | Kekurangan | Ditemukan di |
|---|---|---|
| **LG-01** | LOINC kosong: 0/38 tes, 0/88 parameter | `master.lab_test`, `master.lab_parameter` |
| **LG-02** | `LabOrderItem` tidak punya status maupun nomor sampel | [medicalrecord.prisma](../prisma/schema/medicalrecord.prisma) |
| **LG-03** | Simpan hasil memindahkan **seluruh order** ke Divalidasi; hasil susulan ditolak | [labResultService](../src/lib/services/lab/labResultService.ts) |
| **LG-04** | Tidak ada koreksi sesudah Selesai, dan tidak ada kolom sumber/versi hasil | [labResultService](../src/lib/services/lab/labResultService.ts) |
| **LG-05** | Order rawat jalan lahir berstatus Diterima, padahal batal hanya boleh saat Menunggu → **tidak pernah bisa dibatalkan** | [labOrderService](../src/lib/services/lab/labOrderService.ts) |
| **LG-06** | Status Ditolak ada di daftar, tetapi tidak ada jalan untuk mencapainya | [labOrderService](../src/lib/services/lab/labOrderService.ts) |
| **LG-07** | Simpan hasil mewajibkan petugas yang ditugaskan di lab; hasil mesin tidak punya pelaku | [labAssignment](../src/lib/services/lab/labAssignment.ts) |
| **LG-08** | Satuan belum dipetakan ke UCUM ([FG-55](FHIR-GAP.md)) | Katalog Lab |
| **LG-09** | Tagihan lab dihitung dari order; item ditolak atau dibatalkan harus dikecualikan | [billingProjectionService](../src/lib/services/billing/billingProjectionService.ts) |
| **LG-10** | Tab QC & manajemen masih data contoh | Landing Laboratorium |

Untuk LG-07, hasil dari LIS dicatat dengan sumber `LIS` dan pelaku sistem. Pengecekan penugasan tetap berlaku untuk entry
manual dan validasi. **Jangan** memakai akun pengguna biasa sebagai akun mesin.

### 12.2 Model data usulan

Perubahan pada `medicalrecord`, semuanya kolom tambahan:

| Tabel | Tambahan |
|---|---|
| `lab_order_item` | `status`, `alasan_tolak`, `ditolak_at/oleh`, `sampel_id`, `order_ulang_dari_id` |
| `lab_sampel` _(baru)_ | `nomor` unik, order, jenis spesimen, waktu ambil/terima, kondisi, checklist penerimaan |
| `lab_result` | `sumber` (manual/LIS), `versi`, `menggantikan_id`, `alasan_revisi`, waktu final LIS, nama validator LIS |

Hasil per pemeriksaan disimpan sebagai `lab_result` tersendiri yang memuat nilai pemeriksaan itu saja, mempertahankan pola
tambah-saja yang sudah ada.

Skema baru `lis`:

| Tabel | Isi |
|---|---|
| `konfigurasi` | Alamat server perantara dan API OpenELIS, mode, kunci terenkripsi, jeda, penanda versi |
| `peta_tes`, `peta_parameter`, `peta_spesimen` | Kode EHIS ↔ LOINC/kode LIS, satuan, konversi, aktif, disetujui oleh |
| `kirim_antrean` | Order yang harus dikirim atau dibatalkan, jumlah percobaan, galat. Satu entri aktif per order |
| `tautan` | Item EHIS ↔ ID resource ↔ nomor aksesi LIS |
| `hasil_masuk` | Kiriman asli terenkripsi, sidik isi, status olah, alasan ditinjau |
| `log` | Tiap panggilan: operasi, hasil, durasi. Tanpa isi klinis |

### 12.3 Hak akses

| Resource | Aksi | Peran usulan |
|---|---|---|
| `lis.konfigurasi` | baca, ubah | Admin |
| `lis.pemetaan` | baca, ubah | Admin, penanggung jawab lab |
| `lis.monitor` | baca, ubah (kirim/olah ulang) | Analis, penanggung jawab lab |
| `ancillary.lab.worklist` · `.validate` · `.critical` | tetap | tetap |

Koreksi hasil tervalidasi memakai `ancillary.lab.validate`.

---

## 13. Keamanan dan privasi

| ID | Aturan |
|---|---|
| LIS-S1 | Server LIS, server perantara, dan alat berada di segmen jaringan sendiri. Hanya server EHIS dan OpenELIS yang boleh masuk ke server perantara; hanya server EHIS yang boleh memanggil API OpenELIS, dengan akun khusus berhak minimal. Tidak ada akses dari internet |
| LIS-S2 | TLS wajib di luar satu mesin yang sama. `allowHTTP` milik OpenELIS dimatikan. Protokol alat (ASTM/HL7) umumnya tidak terenkripsi, sehingga jaringan alat harus terpisah |
| LIS-S3 | OpenELIS terpasang dengan akun `admin` bawaan yang **diumumkan di dokumentasi**. Ganti sebelum terhubung ke jaringan RS |
| LIS-S4 | Kunci konektor disimpan di server, terenkripsi, tidak pernah tampil kembali di layar |
| LIS-S5 | NIK, alamat, telepon, dan data penjamin tidak dikirim ke LIS |
| LIS-S6 | Isi dari LIS dianggap tidak tepercaya: divalidasi Zod, dibatasi ukurannya, dan tidak dirender sebagai HTML |
| LIS-S7 | Data di server perantara dihapus sesudah masa simpan pendek (usulan 30 hari). Rekam medis tetap di EHIS |
| LIS-S8 | Akses OpenELIS memakai akun perorangan, tanpa akun bersama; log aksesnya disimpan |
| LIS-S9 | Backup harian server LIS dan uji pemulihan sebelum dipakai penuh |

Temuan saat implementasi dicatat di [SECURITY-GAP](SECURITY-GAP.md).

---

## 14. Uji kelayakan sebelum membangun

Dijalankan di **server atau PC terpisah** dengan data pasien palsu, **bukan** di laptop pengembang (RAM terbatas).
Contoh order cukup dikirim dengan berkas FHIR buatan tangan, belum memerlukan kode EHIS.

| ID | Yang dibuktikan | Lulus bila | Bila gagal |
|---|---|---|---|
| **SP-1** | Order berisi beberapa tes menjadi **satu** sampel. Bandingkan: (a) satu `Task`, satu `ServiceRequest` per tes; (b) satu `ServiceRequest` ber-LOINC panel; (c) satu `Task` per tes; (d) tes pertama lewat `Task`, sisanya ditambahkan lewat API sesudah aksesi | Petugas cukup sekali memindai untuk satu tabung | Pertimbangkan kontribusi kode ke OpenELIS, atau kandidat lain |
| **SP-2** | Alat utama RS terbaca lewat Analyzer Bridge atau plugin | Satu hasil asli dari alat masuk ke OpenELIS 3.3.0 | Hitung biaya menulis plugin, atau pakai LIS vendor alat |
| **SP-3** | Petugas lab bisa bekerja dengan antarmukanya | Dua analis menyelesaikan alur penuh dengan bahasa yang tersedia | Terjemahan, atau kandidat lain |
| SP-4 | Yang dikirim saat koreksi, sampel ditolak, tes dibatalkan, dan hasil diulang | Keempatnya bisa dibedakan EHIS, dan `DELETE` membatalkan tes yang belum dikerjakan | Baca status lewat API OpenELIS; pembatalan dikerjakan manual di LIS |
| SP-5 | Nilai `<0,01`, desimal, kualitatif, dan titer tidak berubah | Nilai sama persis | Aturan khusus per parameter |
| SP-6 | Hasil sampai ke server perantara, termasuk sesudah server itu mati 1 jam | Tidak ada hasil hilang | Andalkan rekonsiliasi ke FHIR OpenELIS |
| SP-7 | Autentikasi OpenELIS ke server perantara (Basic/sertifikat) | Berjalan dengan TLS | Batasi lewat jaringan dan proxy |
| SP-8 | Kebutuhan CPU, RAM, disk | Tercatat untuk pengadaan server | — |

**SP-1, SP-2, dan SP-3 menentukan.** Bila salah satunya gagal tanpa jalan keluar yang masuk akal, OpenELIS tidak dilanjutkan.
Pekerjaan Tahap 1 tidak terbuang karena tidak bergantung pada LIS mana pun.

---

## 15. Tahapan

| Tahap | Isi | Selesai bila | Bergantung pada |
|---|---|---|---|
| **0. Uji kelayakan** | Pasang OpenELIS uji, jalankan SP-1…SP-8 | Laporan lanjut / tidak lanjut disetujui | Q1, Q2, server uji |
| **1. Persiapan EHIS** | LIS-FR-A1…A8 | Hasil sebagian, koreksi, tolak sampel, dan barcode berjalan dengan entry manual | Q4. **Bisa berjalan bersamaan dengan Tahap 0** |
| **2. Konektor dengan LIS tiruan** | Skema `lis`, adaptor, antrean, olah hasil, pemetaan, monitor | Semua skenario §8 lulus uji otomatis di mode `mock` | Tahap 0 lulus, Tahap 1 |
| **3. Sambung ke OpenELIS uji** | Mode `dev`, uji kontrak, uji gangguan jaringan | Skenario §8 lulus dengan OpenELIS asli dan data palsu | Tahap 2 |
| **4. Uji coba satu alat** | Satu alat, satu kelompok tes (usulan hematologi). Hasil LIS dibandingkan dengan pembacaan alat | ≥ 100 sampel berturut-turut tanpa selisih, disetujui Sp.PK | Tahap 3, server produksi, SOP |
| **5. Perluasan** | Alat dan tes lain bertahap; hentikan entry manual rutin | Ukuran §3.3 tercapai 1 bulan | Tahap 4 |
| **6. Lanjutan** | QC dari LIS, tes tambahan, validasi di LIS, rilis otomatis terbatas | Diputuskan terpisah | Tahap 5 |

**Cara kembali:** sakelar per pemeriksaan (LIS-FR-D2) dan `LIS_MODE=mati` mengembalikan laboratorium ke entry manual tanpa
perubahan kode.

### 15.1 Strategi pengujian

- Aturan murni (pemetaan status, penanda, deteksi koreksi, pencocokan) diuji sebagai fungsi kecil tanpa database.
- Contoh jawaban OpenELIS direkam saat Tahap 0, dibersihkan dari data pasien, lalu menjadi berkas uji.
- Skrip uji kontrak seperti `eklaim:uji-kontrak`: dijalankan manual, menolak mode `prod`.
- Di laptop hanya lint dan uji file yang berubah. Pemeriksaan penuh di CI.

---

## 16. Pertanyaan terbuka

| # | Pertanyaan | Penjawab | Menghambat |
|---|---|---|---|
| **Q1** | Apakah RS **sudah memakai LIS** atau terikat kontrak KSO alat yang membawa LIS sendiri? | Laboratorium, pengadaan | Seluruh pilihan kandidat |
| **Q2** | Apa merek, tipe, dan sambungan (LAN/serial/file) setiap alat? | Laboratorium | SP-2 |
| **Q3** | Sp.PK memvalidasi di EHIS atau di LIS? Usulan: EHIS selama uji coba | Sp.PK | Tahap 2 |
| **Q4** | Siapa mengambil sampel dan menempel barcode: perawat di ruangan atau petugas lab? Printer label apa? | Laboratorium, keperawatan | LIS-FR-A2 |
| Q5 | Siapa merawat server LIS sehari-hari, dan di server mana? | TI RS | Tahap 0 dan 4 |
| Q6 | Siapa yang menetapkan dan menandatangani LOINC per pemeriksaan? | Penanggung jawab lab | LIS-FR-A1 |
| Q7 | Berapa sampel per hari dan jam tersibuknya? | Laboratorium | Ukuran server |
| Q8 | Apakah hasil belum tervalidasi boleh dilihat IGD untuk kasus gawat? | Sp.PK, Komite Medik | LIS-FR-C6 |

Q4 mengubah alur: bila perawat ruangan yang menempel barcode, nomor sampel harus dibuat saat **pengambilan**, bukan saat Terima di lab.

---

## 17. Risiko

| Risiko | Dampak | Penanganan |
|---|---|---|
| Hasil masuk ke pasien yang salah | **Sangat berat** | Pencocokan ID order **dan** No. RM; tidak ada pencocokan nama; uji berdampingan di Tahap 4 |
| LOINC salah petakan | Hasil salah parameter | Ditetapkan ahli, dicek dua orang, uji satu sampel per tes sebelum diaktifkan |
| Satuan berbeda | Salah baca klinis, kritis terlewat | Satuan beda ditahan (LIS-FR-C3) |
| Koreksi tidak dikenali | Klinisi memakai hasil lama | Bandingkan nilai setiap tarikan + rekonsiliasi harian |
| Alat RS tidak didukung | OpenELIS tidak layak | SP-2 di awal |
| Tidak ada yang merawat server | LIS mati berkepanjangan | Q5 dijawab sebelum Tahap 4; jalur manual selalu ada |
| Perilaku berubah di versi baru OpenELIS | Integrasi putus | Kunci versi; ulang uji kontrak sebelum naik versi |
| Petugas bekerja di dua layar | Penolakan pengguna | Barcode, SP-3, dan mulai dari satu alat |

---

## 18. Sumber

**OpenELIS** (kode versi 3.3.0)

- [Repositori OpenELIS Global 2](https://github.com/DIGI-UW/OpenELIS-Global-2) · [Dokumentasi](https://docs.openelis-global.org) · [Paket Docker](https://github.com/DIGI-UW/openelis-docker)
- [Panduan implementasi FHIR (draf)](https://digi-uw.github.io/openelis-global2-fhir-ig)
- [OpenELIS Analyzer Bridge](https://github.com/DIGI-UW/openelis-analyzer-bridge) · [Plugin alat](https://github.com/DIGI-UW/openelisglobal-plugins)
- Berkas kunci di repositori: `FhirApiWorkFlowServiceImpl`, `TaskInterpreterImpl`, `LabOrderSearchProvider`, `FhirTransformServiceImpl`, `RegisterFhirHooksTask`, `ServiceRequestProvider`, `SpecimenTransformServiceImpl`

**Standar**

- IHE Laboratory (PaLM) Technical Framework Vol. 1, profil Laboratory Testing Workflow: [ihe.net](https://www.ihe.net/resources/technical_frameworks/)
- ISO 15189:2022, dibaca dari draf publik ISO/DIS 15189:2021
- [HL7 FHIR R4: Task](https://hl7.org/fhir/R4/task.html) · [ServiceRequest](https://hl7.org/fhir/R4/servicerequest.html) · [DiagnosticReport](https://hl7.org/fhir/R4/diagnosticreport.html)
