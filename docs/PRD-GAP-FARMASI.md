# PRD — Gap Layanan Farmasi Klinik (detail order `/farmasi/:id`)

| | |
|---|---|
| **Status** | Draft, menunggu tinjauan |
| **Versi** | 0.1 · 21 Desember 2026 |
| **Pemilik produk** | _(isi)_ |
| **Pemilik teknis** | _(isi)_ |
| **Dasar** | Riset regulasi dan standar kefarmasian (21 Des 2026) + pemeriksaan repo pada branch `feat/farmasi-landing-redesign` (commit `16b01bf`) |
| **Dokumen terkait** | [PRD-KEPATUHAN-REGULASI-2027.md](PRD-KEPATUHAN-REGULASI-2027.md) · [FHIR-GAP.md](FHIR-GAP.md) · [fhir-mapping/](fhir-mapping/README.md) (L18–L21) · [TODO-INVENTORY-BACKEND.md](../TODO-INVENTORY-BACKEND.md) · [TODO-BILLING-BACKEND.md](../TODO-BILLING-BACKEND.md) · [ASSIGNMENT-RULES.md](ASSIGNMENT-RULES.md) · [RAWAT-INAP-RECORD-RULES.md](RAWAT-INAP-RECORD-RULES.md) · [TECH_DEBT.md](../TECH_DEBT.md) |

> **Ringkasan.** Alur order resep EHIS sudah berjalan di database dari order dokter sampai penyerahan: telaah tiga aspek tersimpan, stok keluar dari Inventory, tagihan terproyeksi, dan paket FHIR Medication/MedicationDispense terbentuk. Celahnya ada di **kebenaran data yang diserahkan** dan **dukungan keputusan klinis**. Obat pengganti (substitusi) tidak ikut ke stok, tagihan, maupun SATUSEHAT. Batch dan tanggal kedaluwarsa yang diserahkan tidak tercatat. Penyiap, pemeriksa akhir, dan penerima tidak dibedakan. Telaah klinis masih bergantung pada ingatan apoteker karena alergi, data master obat, fungsi ginjal, dan berat badan tidak dibaca. PTO, MESO, dan DRP hanya tampilan tanpa penyimpanan. PRD ini menetapkan perbaikan dalam lima tahap yang hanya menambah ke struktur yang sudah ada.

---

## 1. Latar belakang

Pada 21 Desember 2026 kami memetakan standar pelayanan kefarmasian rumah sakit terkini terhadap halaman detail order Farmasi (`/ehis-care/farmasi/:id`), lalu menelusuri jalur datanya di server. Temuan utamanya:

- **Fondasi alur sudah benar.** Status order `Menunggu → Diterima → Ditelaah | Dikembalikan → Selesai` dijaga server dalam transaksi. Telaah PMK 72/2016 tiga aspek tersimpan di `medicalrecord.ResepTelaah` dalam bentuk yang siap dipetakan ke QuestionnaireResponse. Penyerahan tersimpan di `medicalrecord.ResepDispensing`, mengurangi stok depo lewat `dispenseService.dispenseOut` (FEFO), dan memicu sinkron FHIR lewat outbox.
- **Tampilan baru selesai.** Tab Layanan Farmasi sudah ditata ulang (commit `16b01bf`): langkah Telaah → Siapkan & serahkan → Dokumen + Riwayat, daftar obat resep tampil saat telaah, dan ada dialog konfirmasi penyerahan.
- **Tetapi beberapa isian di layar tidak punya jalur data yang benar.** Substitusi, batch, peran petugas, dan hasil telaah untuk dokter berhenti di layar atau di satu tabel saja. Tab klinis (PTO, MESO, DRP) membaca data tiruan dan hilang saat halaman dimuat ulang.

## 2. Masalah yang diselesaikan

1. **Data penyerahan tidak sama dengan yang terjadi.** Bila apoteker mengganti obat (substitusi generik yang disetujui di telaah), stok yang dikurangi, tagihan yang dibuat, dan resource FHIR yang dikirim tetap memakai obat yang diresepkan. Tagihan juga memakai jumlah yang diresepkan, bukan yang diserahkan.
2. **Penarikan obat (recall) tidak bisa ditelusuri ke pasien.** Batch dan kedaluwarsa obat yang diserahkan tidak tercatat di dispensing, label, maupun FHIR, padahal ledger Inventory sudah menyimpan `batchId` per mutasi.
3. **Pemisahan tugas PKPO tidak terbukti.** Penyiap obat, pemeriksa akhir, dan penerima obat tidak dicatat terpisah. Status "Siap Diserahkan" hanya ada di tampilan dan tidak pernah disimpan server.
4. **Telaah klinis tanpa dukungan data.** Alergi di layar Farmasi berasal dari data tiruan (`getPatientAllergies`). Penanda LASA dan formularium ditebak dari nama obat. Kolom klinis master Obat (HAM, LASA, golongan, restriksi, batas resep, kode Fornas, zat aktif KFA) tidak dibaca. Berat badan, kreatinin/eGFR, dan resep aktif lain di kunjungan yang sama tidak ditampilkan. Tidak ada cek otomatis untuk alergi, duplikasi, interaksi, dosis, atau fungsi ginjal.
5. **Lingkaran umpan balik ke dokter terputus.** Bila resep dikembalikan, dokter hanya melihat status "Dikembalikan" di riwayat order tanpa alasannya, dan order pengganti tidak tertaut ke order asal.
6. **Asuhan kefarmasian klinis tidak terdokumentasi.** PTO, MESO, dan DRP tidak tersimpan, sehingga tidak bisa menjadi bukti akreditasi maupun bahan laporan MESO ke BPOM.
7. **Bentuk resep belum lengkap.** Racikan, iter, penyerahan sebagian, salinan resep, obat kronis BPJS (7 + 23 hari), dan alur PPRA antibiotik belum didukung.

## 3. Tujuan, non-tujuan, dan ukuran keberhasilan

### Tujuan

| ID | Tujuan | Ukuran keberhasilan (usulan, disepakati saat tinjauan) |
|---|---|---|
| G1 | Data penyerahan identik di stok, tagihan, dan SATUSEHAT | 100% penyerahan baru punya baris per obat aktual (kode, jumlah, batch, kedaluwarsa); selisih stok vs tagihan vs MedicationDispense = 0 pada uji rekonsiliasi bulanan |
| G2 | Recall bisa ditelusuri | Untuk satu batch, daftar pasien penerima bisa ditarik dalam < 1 menit dari sistem |
| G3 | Pemisahan tugas terbukti | 100% penyerahan baru mencatat penyiap, pemeriksa akhir/penyerah, dan penerima; narkotika/psikotropika mencatat petugas kedua dari roster |
| G4 | Telaah klinis berbasis data | 100% telaah baru menyimpan hasil cek otomatis beserta alasan bila peringatan diabaikan; alergi dan master obat dibaca dari DB, bukan tiruan |
| G5 | Umpan balik ke dokter | Alasan pengembalian tampil di riwayat order dokter; order revisi tertaut ke order asal |
| G6 | Asuhan klinis tersimpan | PTO, MESO, dan DRP tersimpan per kunjungan dan bisa dicetak/diekspor; MESO punya status kirim dan nomor laporan |

### Non-tujuan

- Menulis ulang alur telaah/dispensing yang sudah DB-wired. Semua perubahan bersifat tambahan.
- Membangun basis pengetahuan interaksi obat berlisensi sendiri. Tahap awal memakai tabel kurasi RS (lihat Q3).
- Integrasi langsung ke e-MESO BPOM atau Apotek Online BPJS sebelum spesifikasinya tersedia. Tahap awal menyiapkan data dan cetakan.
- Mengubah modul Inventory. Farmasi hanya memakai primitif yang sudah ada (`postMovement` dengan `batchNo`, `reverseDispenseOut`).

## 4. Konteks regulasi dan standar

| Acuan | Isi yang relevan | Status (per riset 21 Des 2026) | Gap terkait |
|---|---|---|---|
| PMK 72/2016 Standar Pelayanan Kefarmasian di RS | Pengkajian resep tiga aspek, dispensing, PIO, konseling, visite, PTO, MESO, EPO, rekonsiliasi | Berlaku; belum ditemukan pengganti | GF-01, GF-06, GF-13 |
| STARKES — KMK HK.01.07/MENKES/1596/2024, bab PKPO | Seleksi, penyimpanan, peresepan, penyiapan & penyerahan (PKPO 5), pemberian, pemantauan efek obat | Menggantikan SNARS 1.1 sejak 4 Okt 2024; dalam studi, PKPO 5 sering bernilai terendah | GF-02–GF-05, GF-11 |
| Permenkes 5/2023 Narkotika, Psikotropika, Prekursor | Pencatatan dan pelaporan; mencabut PMK 3/2015 | Berlaku | GF-09, GF-16 |
| Peraturan BPOM 4/2026 Farmakovigilans | Pelaporan efek samping; mencabut Perban 15/2022. e-MESO 2.0 (`e-meso.pom.go.id`) diluncurkan Mei 2026 | Ditetapkan 23 Feb 2026 | GF-06 |
| Peraturan BPOM 5/2026 Pengelolaan obat di fasilitas pelayanan kefarmasian | Pengadaan, penerimaan, penyimpanan, peracikan, penyerahan, pengembalian, pemusnahan, pelaporan; menggantikan Perban 24/2021 | Berlaku | GF-03, GF-08, GF-11 |
| Peraturan BPOM 22/2022 Kode 2D | Otentikasi untuk obat keras/N/P, identifikasi untuk produk lain | Berlaku | GF-03 (opsi pindai) |
| Permenkes 28/2021 Pedoman penggunaan antibiotik + Permenkes 8/2015 PPRA | Kategori AWaRe, antibiotik restriksi, indikasi, durasi | Berlaku | GF-07 |
| Permenkes 3/2023 Standar tarif JKN | Obat kronis FKRTL: 7 hari dalam paket INA-CBG + sampai 23 hari di luar paket; PRB 30 hari | Berlaku | GF-10 |
| KMK HK.01.07/MENKES/730/2025 | Nilai klaim obat PRB, kronis, kemoterapi, alteplase (505 item); menggantikan KMK 1665/2024 | Ditetapkan 14 Jul 2025 | GF-10 |
| SATUSEHAT Lampiran Terminologi (RJ) | Racikan: `Medication.ingredient.strength`, `MedicationRequest.dispenseRequest.quantity`, extension `MedicationType` (NC = non-racikan) | Berlaku | GF-02, GF-03, GF-08 |
| Literatur CDSS | Tingkat pengabaian peringatan 49–96%; perbaikannya peringatan bertingkat dan sesuai konteks pasien | — | GF-01 |
| INM "Kepatuhan penggunaan Formularium Nasional" (PMK 30/2022) | Indikator mutu nasional | **Dari ingatan, belum diverifikasi** | GF-12 |

## 5. Kondisi saat ini

### 5.1 Yang sudah ada dan tinggal dipakai

| Kemampuan | Lokasi | Dipakai untuk |
|---|---|---|
| Keluar stok dari batch tertentu (`batchNo`) atau FEFO, `batchId` per mutasi | [movementService.ts](../src/lib/services/inventory/movementService.ts) `outflowFEFO` | GF-03 |
| Keluar stok best-effort + kompensasi saat batal | [dispenseService.ts](../src/lib/services/inventory/dispenseService.ts) `dispenseOut` / `reverseDispenseOut` | GF-02, GF-03, GF-04 |
| Satu order bisa punya beberapa dispensing (relasi `dispensings`) | `prisma/schema/medicalrecord.prisma` `ResepOrder` | GF-09 (sebagian, iter) |
| `ResepItem.bzaKode`, `AsesmenAlergi.bzaKode`, `Obat.kfa.zatAktif` | schema medicalrecord + obat | GF-01 (pencocokan alergi, duplikasi) |
| Kolom klinis master Obat: `isHAM`, `isLASA`, `lasaPairIds`, `golongan`, `isRestricted`, `kontraindikasi`, `dosisDewasa`, `dosisAnak`, `interaksiObat`, `kodeFornas`, `batasResepPerKunjungan`, `kategori` | `prisma/schema/obat.prisma` | GF-01, GF-07 |
| Hasil Lab per parameter (`nilai`, rujukan, flag N/H/L/C) | `LabResultValue` | GF-01 (kreatinin/kalium/INR), GF-06 (PTO) |
| Alergi per kunjungan + per pasien + NKA | `AsesmenAlergi`, `PasienAlergiAwal`, `AsesmenAlergiNka` | GF-01 |
| Paket FHIR dispense per baris | [medicationSyncService.ts](../src/lib/services/fhir/medicationSyncService.ts) | GF-02, GF-03 |
| Tagihan proyeksi per item dengan `sourceRef` tetap | [billingProjectionService.ts](../src/lib/services/billing/billingProjectionService.ts) | GF-02, GF-15 |
| Akses Apoteker lintas unit (`isAncillaryActor`) | `careUnit.ts` | GF-06 |

### 5.2 Titik yang perlu diubah

| Titik | Perilaku sekarang | Masalah |
|---|---|---|
| `resepService.dispensing()` | `dispenseOut` dengan `kodeObat` dan `jumlah` **asli** tiap `ResepItem` | Substitusi dan jumlah aktual diabaikan |
| `billingProjectionService` (resep) | 1 charge per `ResepItem`, `qty: it.jumlah`, `hargaSatuan: it.harga` | Menagih yang diresepkan, bukan yang diserahkan |
| `medicationSyncService` (dispense) | Medication = obat order; tanpa `batch`, tanpa `substitution` | SATUSEHAT menerima data yang tidak sesuai |
| `mapDbResepOrder` (FE) | HAM/LASA/formularium ditebak dari nama; alergi dari `getPatientAllergies` tiruan | Telaah tanpa data nyata |
| `ResepOrderDTO` klinis | Tanpa telaah/alasan (hanya `ResepOrderFarmasiDTO.telaah`) | Dokter tidak tahu alasan pengembalian |
| PTO/MESO/DRP pane | Store tiruan `getPTOForItems` / `getMESOForRM` / `getDRPForRM` | Tidak tersimpan |
| `FarmasiOrderHeader` | Usia dan jenis kelamin saja | Tanpa BB, alergi, eGFR |
| `rekonContextFor(unit)` | `unit === "IGD" ? "igd" : "ri"` | Order RJ masuk konteks RI |
| Komentar `ResepDispensing` | Mengacu PMK 3/2015 | Sudah dicabut Permenkes 5/2023 |
| Antrean BPJS | Task 7 dikirim saat obat diserahkan | Task 7 = "obat selesai dibuat", seharusnya saat penyiapan selesai |

## 6. Daftar gap

Prioritas: **P0** = data salah atau risiko keselamatan pasien · **P1** = kewajiban standar/akreditasi belum didukung · **P2** = mutu dan kelengkapan.

| ID | Prioritas | Gap | Akibat | Tahap |
|---|---|---|---|---|
| GF-01 | P0 | Telaah tanpa cek klinis otomatis; alergi/master obat tiruan; header tanpa BB/alergi/eGFR | Alergi, duplikasi, dosis berlebih, atau kontraindikasi ginjal bisa lolos | F2 |
| GF-02 | P0 | Substitusi tidak mengalir ke stok, tagihan, FHIR | Stok obat pengganti tidak berkurang, obat asli berkurang; tagihan & SATUSEHAT salah | F1 |
| GF-03 | P0 | Batch/kedaluwarsa obat yang diserahkan tidak tercatat (dispensing, label, FHIR) | Recall tidak bisa ditelusuri ke pasien | F1 |
| GF-04 | P0 | Penyiap, pemeriksa akhir/penyerah, penerima tidak dipisah; "Siap Diserahkan" tidak tersimpan; 5 benar per obat tidak tersimpan | Bukti PKPO 5 tidak ada; petugas kedua N/P diketik bebas | F1 |
| GF-05 | P0 | Alasan pengembalian tidak sampai ke dokter; revisi tidak tertaut | Dokter menebak, order ganda, waktu tunggu bertambah | F2 |
| GF-06 | P1 | PTO, MESO, DRP tidak tersimpan; MESO tanpa status kirim/nomor laporan; reaksi tidak masuk daftar alergi | Bukti asuhan kefarmasian dan laporan farmakovigilans tidak ada | F3 |
| GF-07 | P1 | PPRA: tanpa AWaRe, persetujuan antibiotik restriksi, indikasi, rencana durasi, stop order | Kepatuhan PPRA tidak bisa diukur | F5 |
| GF-08 | P1 | Racikan tidak didukung di `ResepItem` dan FHIR | Resep racikan ditulis sebagai catatan bebas | F4 |
| GF-09 | P1 | Iter, penyerahan sebagian, salinan resep belum ada | Pasien dengan stok kurang/iter tidak terlayani di sistem | F4 |
| GF-10 | P1 | Obat kronis BPJS 7 + 23 hari dan PRB; `apolAdapter` masih stub | Bagian non-INA-CBG tidak terklaim | F5 |
| GF-11 | P1 | Rawat inap: tanpa siklus UDD/ODD, retur ruangan dari dispensing, gerbang MAR "obat sudah diserahkan" | MAR bisa mencatat obat yang belum diserahkan | F5 |
| GF-12 | P2 | Pelaporan IKP/KNC dari Farmasi dan INM kepatuhan Fornas | Indikator dihitung manual | F5 |
| GF-13 | P2 | Konseling, PIO, visite per pasien belum tersimpan (PIO masih store memori) | Bukti layanan farmasi klinis tidak ada | F3 |
| GF-14 | P2 | `rekonContextFor` memetakan RJ ke RI | Label fase rekonsiliasi salah untuk order RJ | F1 |
| GF-15 | P0 | Tagihan obat = jumlah order, bukan jumlah diserahkan | Pasien ditagih obat yang tidak diterima | F1 |
| GF-16 | P2 | Rujukan regulasi usang (PMK 3/2015) di skema | Dokumentasi menyesatkan | F1 |
| GF-17 | P2 | TECH_DEBT usang: "Dispensing → OUT Inventory" (sudah ada) dan "Apoteker tak bisa rekonsiliasi IGD/RI" (sudah bypass) | Prioritas tim salah arah | F1 |

## 7. Prinsip penyesuaian

1. **Skema hanya bertambah.** Kolom nullable atau tabel anak baru. Migrasi lewat `prisma db execute` → `migrate resolve --applied` → `generate`; tidak memakai `migrate dev` (checksum migrasi lama sudah drift).
2. **Order lama tetap terbaca.** Bila tabel baru kosong untuk satu order, layar, tagihan, dan FHIR jatuh ke data lama (item order).
3. **Aturan klinis = modul murni** bersama FE dan server, beruji unit, mengikuti pola `aturanImplementasi` / `aturanTerapi`.
4. **Server otoritatif.** Nama petugas diturunkan dari akun login atau roster (pola [ASSIGNMENT-RULES](ASSIGNMENT-RULES.md)), bukan isian bebas. Validasi batch, stok, dan substitusi di Service.
5. **Panggilan eksternal di luar transaksi DB** (outbox), sama seperti FHIR dan BPJS sekarang.
6. **Tabel klinis unit-agnostik**, kunci `kunjunganId`, tanpa kolom unit ([RAWAT-INAP-RECORD-RULES](RAWAT-INAP-RECORD-RULES.md) R1).
7. **File ≤ 800 baris**; komponen baru di bawah `src/components/farmasi/tabs/layananFarmasi/` dan `src/components/farmasi/tabs/klinis/`.

## 8. Kebutuhan per tahap

### F1 — Penyerahan obat yang tercatat benar (GF-02, -03, -04, -14, -15, -16, -17)

**Data**

- Tabel anak baru `medicalrecord.resep_dispensing_item`, satu baris per obat yang benar-benar diserahkan:
  - `resep_item_id` (asal), `obat_id`/`kode_obat`/`nama_obat` aktual, `substitusi_dari` (kode obat order bila berbeda);
  - `jumlah`, `satuan`, `batch_no`, `expiry_date`, `bud` (opsional);
  - `harga_satuan` snapshot master Obat aktual;
  - `lima_benar` (JSONB checklist), `label_dicetak` (bool), `alasan_selisih` (wajib bila jumlah ≠ order).
- Kolom baru di `ResepDispensing`:
  - `penyiap_user_id` / `penyiap_nama` (akun login saat Siapkan);
  - `penyerah_user_id` / `penyerah_nama` (akun login saat Serahkan; pemeriksa akhir);
  - `penerima_nama`, `penerima_hubungan` (Pasien / Keluarga / Perawat ruangan / Lainnya);
  - `petugas2_pegawai_id` (pendamping N/P dari roster; `petugas2Nar` teks lama dipertahankan untuk baris lama);
  - `disiapkan_at`, `diserahkan_at` (dicap sekali).
- Status order baru **`Disiapkan`** di antara `Ditelaah` dan `Selesai` (kolom status bertipe String, tanpa migrasi enum).

**Server**

| Kebutuhan | Rincian |
|---|---|
| FR-F1.1 `POST /farmasi/resep/:id/siapkan` | Ditelaah → Disiapkan. Validasi per baris: obat = obat order atau substitusi yang disetujui di telaah terakhir; batch milik depo order dan belum kedaluwarsa; stok cukup. Tulis `ResepDispensing` + item. Stok keluar per batch terpilih (`postMovement` dengan `batchNo`) dengan obat aktual dan jumlah aktual. Gate `ancillary.farmasi.serah:create` + roster Farmasi. |
| FR-F1.2 `POST /farmasi/resep/:id/serahkan` | Disiapkan → Selesai. Isi penerima, edukasi, cek ganda N/P (petugas kedua ≠ penyerah, dari roster). Penyerah boleh sama dengan penyiap hanya bila konfigurasi RS mengizinkan (Q1). Enqueue FHIR `dispense`. |
| FR-F1.3 Batal penyiapan | Disiapkan → Ditelaah dengan alasan; stok dikembalikan lewat `reverseDispenseOut`. |
| FR-F1.4 `GET /farmasi/resep/:id/stok-batch` | Daftar batch per obat (order + kandidat substitusi) di depo, urut kedaluwarsa terdekat, sisa tersedia. |
| FR-F1.5 Jalur lama | `POST /farmasi/resep/:id/dispensing` dipertahankan sementara = siapkan + serahkan dalam satu transaksi dengan batch FEFO otomatis; dihapus sesudah FE beralih. |
| FR-F1.6 Antrean BPJS | Task 7 dikirim saat Siapkan; Serahkan tidak mengirim task. |
| FR-F1.7 Tagihan | `billingProjectionService`: bila order punya baris `resep_dispensing_item`, charge = obat aktual × jumlah aktual × harga snapshot; `sourceRef` tetap `resep:<orderId>:<itemId>` agar diskon per item tetap menempel. Tanpa baris → perilaku lama. |
| FR-F1.8 FHIR | Medication = obat aktual (KFA `93…`) dengan `batch {lotNumber, expirationDate}`; MedicationDispense: `quantity` aktual, `substitution {wasSubstituted, type, reason}`, `whenPrepared`, `whenHandedOver`, `receiver` (teks penerima), `performer` penyiap & penyerah. |

**Layar**

- Langkah tab Layanan Farmasi: Telaah → **Siapkan** → **Serahkan** → Dokumen (+ Riwayat).
- `KartuSiapkanObat`: pemilih batch per obat (FEFO terpilih otomatis, bisa diganti, peringatan kedaluwarsa < 3 bulan), jumlah aktual + alasan selisih, obat pengganti tampil berdampingan dengan obat order.
- Label dan etiket dicetak di langkah Siapkan dan memuat batch, kedaluwarsa, BUD; Dokumen bisa mencetak ulang.
- Langkah Serahkan: `PanelPenyerahan` + `CekGandaEdukasi` + isian penerima; petugas kedua N/P = pilihan roster.
- Worklist dan ubin landing mengenali status `Disiapkan` (tahap "Siap diserahkan" kini dari server).

**Lain-lain**

- `rekonContextFor`: RJ → konteks RJ (atau `igd` bila komponen hanya mengenal dua konteks; diputuskan saat implementasi).
- Komentar skema PMK 3/2015 → Permenkes 5/2023.
- TECH_DEBT: tutup butir "Dispensing → OUT Inventory" dan "Apoteker rekonsiliasi IGD/RI"; catat sisa yang benar.

**Kompatibilitas.** Dispensing lama tanpa item ditampilkan dari item order tanpa batch; tagihan & FHIR tetap seperti sekarang untuk order itu.

**Selesai bila**: uji service (siapkan/serahkan/batal, substitusi, stok kurang, batch salah depo, petugas kedua sama dengan penyerah) lulus; rekonsiliasi satu order uji menunjukkan stok, tagihan, dan payload FHIR memakai obat, jumlah, dan batch yang sama.

### F2 — Telaah dari data nyata dan cek otomatis (GF-01, GF-05)

**Data obat dan pasien**

- `toFarmasiDTO` menggabungkan master Obat per `kodeObat`: HAM, LASA + pasangan, golongan, restriksi, batas resep per kunjungan, zat aktif (KFA BZA), kode Fornas, status formularium di depo, stok depo.
- Endpoint `GET /farmasi/resep/:id/konteks` (gate `ancillary.farmasi.telaah:read`):
  - alergi dari `AsesmenAlergi` lintas kunjungan pasien + `PasienAlergiAwal` + status NKA;
  - BB/TB terakhir dari TTV;
  - kreatinin terakhir (+ eGFR CKD-EPI 2021 dihitung), kalium, INR bila ada, dengan tanggal hasil;
  - kondisi hamil/menyusui/ginjal dari order;
  - resep aktif lain di kunjungan yang sama.
- `mapDbResepOrder`: tebakan dari nama dan `getPatientAllergies` tiruan dihapus.
- `FarmasiOrderHeader`: BB, alergi (disorot rose bila cocok dengan obat), eGFR.

**Cek otomatis**

- Modul murni `src/lib/farmasi/telaah/cekKlinis.ts`, keluaran temuan bertingkat **blokir / peringatan / info**:
  - alergi (cocok `bzaKode` → nama zat aktif → nama obat);
  - duplikasi zat aktif, termasuk dengan resep aktif lain;
  - obat restriksi tanpa persetujuan (hook ke F5);
  - jumlah melebihi `batasResepPerKunjungan`;
  - fungsi ginjal: obat bertanda penyesuaian ginjal bila eGFR di bawah ambang;
  - HAM tanpa verifikasi ganda; pasangan LASA dalam resep yang sama.
- **F2b** (data terstruktur baru): tabel `master.interaksi_obat` (zat aktif × zat aktif → tingkat + saran + sumber) dan dosis maksimal terstruktur per obat (dewasa/anak per kgBB). Seed awal dari kolom teks `interaksiObat` master secara manual.

**Penyimpanan.** `ResepTelaah` kolom JSONB baru `cek_klinis`: daftar temuan saat telaah + keputusan (diterima/diabaikan) + alasan. Alasan wajib untuk tingkat peringatan; tingkat blokir tidak bisa disetujui tanpa substitusi atau pengembalian.

**Ke dokter**

- `ResepOrderDTO` klinis + `telaahTerakhir { hasil, alasanKembali, apoteker, waktu }`.
- [RiwayatOrderResep](../src/components/shared/resep/RiwayatOrderResep.tsx): alasan pengembalian tampil, tombol **Revisi** memakai `onCopy` yang sudah ada.
- `ResepOrder.revisi_dari_id` (nullable); worklist Farmasi menampilkan "revisi dari …".

**Selesai bila**: uji unit `cekKlinis` (alergi lintas nama dagang, duplikasi lintas order, eGFR, batas resep) lulus; telaah tanpa alasan untuk temuan peringatan ditolak server.

### F3 — Asuhan kefarmasian klinis tersimpan (GF-06, GF-13)

- Tabel baru (append-only, soft-delete beralasan, kunci `kunjungan_id` + `resep_item_id` opsional):
  - `medicalrecord.farmasi_pto` + `farmasi_pto_observasi` (parameter, nilai, sumber Lab/TTV/manual, penilaian, rekomendasi);
  - `medicalrecord.farmasi_meso` (obat dicurigai, reaksi, onset, keparahan, kausalitas Naranjo/WHO-UMC, tindakan, outcome, status Draf/Dikirim, nomor laporan e-MESO, tanggal kirim);
  - `medicalrecord.farmasi_drp` (PCNE V9: masalah, penyebab, intervensi, penerimaan intervensi, outcome);
  - `medicalrecord.farmasi_konseling` (topik, penerima, metode, pemahaman) — PIO per pasien ikut di sini; PIO umum tetap di modul PIO.
- RBAC baru `clinical.farmasiklinis`: Apoteker read/create/update; Dokter dan Perawat read.
- Skema per tab di `src/lib/schemas/farmasiKlinis/`.
- PTO membaca nilai dari Lab dan TTV; apoteker menulis penilaian dan rekomendasi saja.
- MESO: cetak formulir kuning MESO, status kirim, tombol **Catat sebagai alergi/intoleransi** → `AsesmenAlergi` kunjungan berjalan.
- DRP: intervensi bisa disalin ke CPPT Apoteker.
- Store tiruan `getPTOForItems` / `getMESOForRM` / `getDRPForRM` dihapus.

**Selesai bila**: tiap tab bertahan setelah muat ulang; data terlihat dari kunjungan lain pasien yang sama (riwayat); MESO yang dicatat sebagai alergi muncul di peringatan telaah berikutnya.

### F4 — Racikan, iter, penyerahan sebagian (GF-08, GF-09)

- **Prasyarat:** form resep IGD [ResepPasienTab](../src/components/igd/tabs/ResepPasienTab.tsx) (1.686 baris) disatukan ke [ResepPane](../src/components/shared/medical-records/resep/ResepPane.tsx) bersama RI/RJ, sesuai TECH_DEBT.
- **Data:**
  - `ResepItem.jenis` (Tunggal / Racikan), `bentuk_sediaan`, `jumlah_racikan`, `dtd` (bool), `bud`;
  - tabel anak `medicalrecord.resep_item_komponen` (obat, dosis per bungkus, satuan, jumlah total);
  - `ResepOrder.iter` (0–n) dan `iter_ke` pada dispensing.
- **Penyerahan sebagian:** status order `Sebagian` dengan sisa per item (dari `resep_dispensing_item`); dispensing berikutnya menambah baris, bukan menimpa.
- **Cetakan:** salinan resep (copy resep/apograph) di Dokumen, di `src/components/cetakan/farmasi/`.
- **FHIR:** Medication racikan dengan `ingredient[]` + `strength`, extension `MedicationType` (racikan vs NC), `dispenseRequest.quantity` total.
- **Tagihan:** komponen racikan per obat + jasa racik (perlu tarif, lihat Q5).

### F5 — Menunggu kebijakan RS (GF-07, GF-10, GF-11, GF-12)

- **PPRA:** kolom `aware_kategori` di master Obat; resep antibiotik wajib indikasi (empiris/definitif/profilaksis) + rencana durasi; antibiotik Reserve/restriksi butuh persetujuan (peran ditentukan Q4) sebelum bisa ditelaah; pengingat stop order; laporan DDD per 100 hari rawat.
- **Obat kronis BPJS:** penanda kronis/PRB per item; pemecahan otomatis 7 hari (INA-CBG) + 23 hari (non-INA-CBG); tagihan dipisah per cakupan; klaim lewat Apotek Online setelah spesifikasi tersedia (`apolAdapter` saat ini stub).
- **Rawat inap:** UDD/ODD per jadwal pemberian, retur obat ruangan menautkan `PengembalianObat` ke `resep_dispensing_item` (batch kembali ke stok), gerbang MAR hanya untuk obat yang sudah diserahkan.
- **Mutu:** pelaporan IKP/KNC dari layar Farmasi (bergantung epik IKP di PRD Kepatuhan), INM kepatuhan Fornas dari `kodeFornas` item vs total item.

## 9. Kebutuhan non-fungsional

| Area | Kebutuhan |
|---|---|
| Keamanan | Gate RBAC per endpoint; roster Farmasi untuk aksi tulis (ASSIGNMENT-RULES); nama petugas dari server; log akses baca untuk endpoint konteks pasien (pola `aksesLog`). Cek OWASP S1–S11 per PR. |
| Konsistensi | Siapkan = satu transaksi (dispensing + item + status + stok); kegagalan stok membatalkan penyiapan (berbeda dengan `dispenseOut` best-effort sekarang — Q2). |
| Konkurensi | Transisi status terjaga `UPDATE … WHERE status IN (…)`; klik ganda tidak menggandakan stok. |
| Kinerja | Endpoint konteks ≤ 1 kueri per sumber (alergi, TTV, Lab, resep aktif), tanpa N+1. |
| Aksesibilitas & UI | shadcn, tombol xs, tanpa ungu/violet/indigo, angka Geist `tabular-nums`. |
| Pengujian | Uji service per tahap; `npm run check:changed` lokal; tsc/lint penuh di CI. |

## 10. Urutan rilis dan branch

| Urutan | Tahap | Branch usulan | Bergantung pada |
|---|---|---|---|
| 0 | Merge `feat/farmasi-landing-redesign` (tampilan Layanan Farmasi baru) | — | — |
| 1 | F1 Penyerahan tercatat benar | `feat/farmasi-penyiapan-serah` | 0 |
| 2 | F2 Telaah berbasis data | `feat/farmasi-telaah-cds` | 0 (bisa paralel dengan 1, berbeda file) |
| 3 | F2b Interaksi & dosis terstruktur | `feat/farmasi-interaksi-dosis` | 2, Q3 |
| 4 | F3 Asuhan klinis tersimpan | `feat/farmasi-klinis-persist` | 2 |
| 5 | F4 Racikan & iter | `refactor/resep-form-terpadu` → `feat/farmasi-racikan-iter` | 1 |
| 6 | F5 PPRA / kronis / UDD / mutu | per butir | Q4–Q6 |

## 11. Keputusan terbuka

| ID | Pertanyaan | Rekomendasi |
|---|---|---|
| Q1 | Siapkan dan Serahkan dipisah jadi dua langkah yang bisa dikerjakan dua orang? Bolehkah satu orang mengerjakan keduanya (RS kecil, shift malam)? | Dipisah; satu orang boleh lewat konfigurasi RS, tetap tercatat dua cap waktu |
| Q2 | Stok keluar saat Siapkan atau saat Serahkan? Stok kurang membatalkan penyiapan atau tetap best-effort? | Saat Siapkan, dan stok kurang membatalkan (data stok harus benar) |
| Q3 | Sumber data interaksi obat: tabel kurasi RS atau basis data berlisensi? | Kurasi RS dimulai dari daftar kecil interaksi berat |
| Q4 | Siapa yang menyetujui antibiotik restriksi/Reserve (Tim PPRA, SpPD-KPTI, mikrobiolog klinik)? | Menunggu Komite PPRA |
| Q5 | Jasa racik ditagih terpisah? Tarifnya dari mana? | Menunggu kebijakan tarif RS |
| Q6 | Obat kronis non-INA-CBG ditagih lewat Apotek Online milik RS sendiri? Spesifikasi BPJS tersedia? | Menunggu tim klaim |
| Q7 | Pemindaian kode 2D BPOM untuk batch/kedaluwarsa dibutuhkan sekarang? | Belum; pemilih batch manual dulu, pindai menyusul |

## 12. Risiko

| Risiko | Mitigasi |
|---|---|
| Status `Disiapkan` mengubah filter worklist, ubin landing, antrean, dan FHIR sekaligus | Satu konstanta status bersama FE/server; uji worklist & landing di PR F1 |
| Tagihan berubah untuk order yang sudah dibayar sebagian | Hanya order dengan `resep_dispensing_item` yang memakai jalur baru; invoice Final memakai snapshot beku, tidak terpengaruh |
| Peringatan CDS terlalu banyak sehingga diabaikan | Tingkat bertingkat, hanya blokir untuk alergi pasti & duplikasi zat aktif; metrik tingkat pengabaian per jenis peringatan ditinjau bulanan |
| Penyatuan form resep (F4) besar dan menyentuh IGD/RI/RJ | Dikerjakan sebagai branch refactor sendiri tanpa perubahan perilaku sebelum racikan ditambahkan |
| Data alergi lama tanpa `bzaKode` | Pencocokan jatuh ke nama zat aktif lalu nama obat; temuan dari pencocokan nama ditandai "perlu konfirmasi" |

## 13. Acuan

Regulasi dan standar yang dirujuk (riset 21 Des 2026):

- Permenkes 72/2016 tentang Standar Pelayanan Kefarmasian di Rumah Sakit.
- KMK HK.01.07/MENKES/1596/2024 tentang Standar Akreditasi Rumah Sakit (STARKES), bab PKPO.
- Permenkes 5/2023 tentang Narkotika, Psikotropika, dan Prekursor Farmasi.
- Peraturan BPOM 4/2026 tentang Farmakovigilans; portal e-MESO 2.0 (`e-meso.pom.go.id`).
- Peraturan BPOM 5/2026 tentang Pengelolaan Obat di Fasilitas Pelayanan Kefarmasian.
- Peraturan BPOM 22/2022 tentang Penerapan 2D Barcode dalam Pengawasan Obat dan Makanan.
- Permenkes 28/2021 tentang Pedoman Penggunaan Antibiotik; Permenkes 8/2015 tentang Program Pengendalian Resistensi Antimikroba di RS.
- Permenkes 3/2023 tentang Standar Tarif Pelayanan Kesehatan dalam Program JKN.
- KMK HK.01.07/MENKES/730/2025 tentang nilai klaim obat PRB, kronis, kemoterapi, dan alteplase.
- SATUSEHAT, Lampiran Terminologi playbook Rawat Jalan (matriks racikan Medication/MedicationRequest).
- PCNE Classification for Drug-Related Problems V9.
- Literatur tingkat pengabaian peringatan CDSS (49–96%).
- PMK 30/2022 tentang Indikator Nasional Mutu — **perlu verifikasi** butir Fornas.

## Lampiran A — Peta file

| Lapisan | File |
|---|---|
| Halaman detail | [FarmasiOrderDetail.tsx](../src/components/farmasi/FarmasiOrderDetail.tsx) · [FarmasiOrderHeader.tsx](../src/components/farmasi/FarmasiOrderHeader.tsx) · [FarmasiOrderTabs.tsx](../src/components/farmasi/FarmasiOrderTabs.tsx) |
| Layanan Farmasi | [LayananFarmasiTab.tsx](../src/components/farmasi/tabs/LayananFarmasiTab.tsx) · [layananFarmasi/](../src/components/farmasi/tabs/layananFarmasi/) |
| Klinis | [PTOPane.tsx](../src/components/farmasi/tabs/PTOPane.tsx) · [MESOPane.tsx](../src/components/farmasi/tabs/MESOPane.tsx) · [DRPPane.tsx](../src/components/farmasi/tabs/DRPPane.tsx) |
| Skema & DTO | [resep.ts](../src/lib/schemas/resep/resep.ts) · `prisma/schema/medicalrecord.prisma` (`ResepOrder`, `ResepItem`, `ResepTelaah`, `ResepDispensing`) · `prisma/schema/obat.prisma` |
| Service | [resepService.ts](../src/lib/services/resep/resepService.ts) · [dispenseService.ts](../src/lib/services/inventory/dispenseService.ts) · [movementService.ts](../src/lib/services/inventory/movementService.ts) |
| Tagihan | [billingProjectionService.ts](../src/lib/services/billing/billingProjectionService.ts) |
| FHIR | [medicationSyncService.ts](../src/lib/services/fhir/medicationSyncService.ts) |
| Dokter | [RiwayatOrderResep.tsx](../src/components/shared/resep/RiwayatOrderResep.tsx) · [ResepPane.tsx](../src/components/shared/medical-records/resep/ResepPane.tsx) · [ResepPasienTab.tsx](../src/components/igd/tabs/ResepPasienTab.tsx) |
| BPJS | `src/lib/eklaim/apolAdapter.ts` (stub) |
