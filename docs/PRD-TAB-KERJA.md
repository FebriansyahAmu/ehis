# PRD — Tab kerja antar modul

Untuk pengembang EHIS dan penanggung jawab alur loket. Dokumen ini menjelaskan apa yang dibangun, batas performanya, dan urutan kerjanya.

| | |
|---|---|
| Status | Berjalan. Tahap 1–3 dan 4a di `main`, tahap 4b di `feat/draf-rekam-medis` |
| Dibuat | 2026-12-25 |
| Pengguna pertama | Petugas loket (modul Registrasi dan Antrean) |
| Dokumen terkait | [ENGINEERING-RULES.md](ENGINEERING-RULES.md) · [SECURITY-GAP.md](SECURITY-GAP.md) · [BACKEND-AUTH.md](BACKEND-AUTH.md) · [BACKEND-ANTREAN.md](BACKEND-ANTREAN.md) |

## 1. Ringkasan

Petugas loket bekerja di dua modul sekaligus: memanggil nomor di Antrean, lalu mendaftarkan pasien di Registrasi. Setiap kali pindah, halaman yang ditinggalkan dibongkar. Isian yang belum disimpan hilang, daftar kembali ke keadaan awal, dan petugas mencari ulang pasiennya.

Tab kerja menaruh halaman yang sedang dikerjakan di satu bilah. Isian yang belum disimpan bertahan saat petugas pindah tab, dan kembali seperti saat ditinggalkan.

**Aturan utama:** tab yang tidak dibuka tidak menjalankan apa pun. Yang disimpan hanya alamat halaman, isian yang belum disimpan, dan data terakhir yang tampil.

## 2. Keadaan sebelum dikerjakan

| Hal | Keadaan |
|---|---|
| Pindah modul | Dua klik lewat menu modul, selalu ke Beranda modul |
| Tab pasien di dasbor | Ada, tetapi hanya hidup selama dasbor terbuka |
| Pasien Baru, Daftarkan Kunjungan, Ubah Data | Isian hilang saat pindah halaman |
| CPPT, Informed Consent, Pemeriksaan Fisik, Implementasi, Rujukan Keluar, Data Kecelakaan, Update SEP | Draf bertahan di memori, tujuh cara simpan yang ditulis terpisah |
| Logout, sesi habis, ganti akun | Draf dan data di memori **tidak** terhapus ([SG-19](SECURITY-GAP.md)) |
| Skeleton | 37 halaman menahan tampilan 300–500 ms walau data sudah siap |
| `loading.tsx` | Tidak ada, klik baru terlihat hasilnya sesudah server menjawab |

## 3. Tujuan

1. Petugas pindah antara Antrean dan pasien yang sedang didaftarkan dengan satu klik.
2. Isian yang belum disimpan tidak hilang karena pindah halaman.
3. Kecepatan aplikasi sama atau lebih baik dari sebelumnya, berapa pun tab yang terbuka.
4. Data satu petugas tidak pernah terlihat petugas lain di komputer yang sama.

### Bukan tujuan

- Berbagi draf antar komputer atau antar petugas.
- Menyimpan draf ke server atau ke penyimpanan browser.
- Menampilkan dua halaman berdampingan.

### Ukuran keberhasilan

| Ukuran | Batas |
|---|---|
| Permintaan jaringan dan timer dari tab yang tidak dibuka | 0, kecuali satu permintaan jumlah menunggu |
| Elemen halaman saat 8 tab terbuka | Sama dengan 1 tab, ditambah bilah tab |
| Skrip tambahan yang dimuat setiap halaman | Paling besar 8 kB (gzip) |
| Kembali ke tab yang datanya masih diingat | Isi tampil tanpa skeleton |
| Memori sesudah 30 kali pindah tab | Tidak terus naik |

Diukur di build produksi, sebelum dan sesudah tahap 3. Kalau melewati batas, tahap berikutnya ditahan.

Hasil tahap 3 (2026-12-25), diukur di browser tanpa kepala dengan data tiruan:

| Ukuran | Hasil |
|---|---|
| Permintaan dari 8 tab yang terbuka, didiamkan 2,5 detik | 0 |
| Skrip tambahan (gzip, dirakit terpisah) | 2,7 kB, atau 4,9 kB di halaman yang belum memakai `Button` shadcn |
| Kembali ke tab pasien dengan server lambat 1,5 detik | Isi langsung tampil |
| Memori sesudah 30 kali pindah tab | 8,7 MB menjadi 8,9 MB |
| Elemen tambahan dari bilah saat 8 tab terbuka | 97 |
| Ukuran di build produksi | Belum diukur, `next build` dijalankan di CI |

## 4. Pilihan rancangan

| Cara | Kelebihan | Alasan tidak dipilih |
|---|---|---|
| Semua halaman tetap terpasang dan disembunyikan | Kembali seketika | Elemen dan memori naik setiap tab. Lighthouse menganggap di atas 1.400 elemen berlebihan |
| `cacheComponents` milik Next.js | Resmi, posisi gulir ikut bertahan | Paling banyak 3 rute per tingkat. Berlaku untuk seluruh aplikasi: 68 dari 103 halaman membaca data di server dan perlu diubah, dan 626 efek berjalan ulang saat halaman tampil lagi, termasuk yang memuat ulang isi form |
| Tab browser biasa | Tanpa kode | Tiap tab memuat aplikasi penuh. Tetap bisa dipakai dengan Ctrl+klik |
| **Alamat + draf + data terakhir** | Tab diam tanpa beban | **Dipilih.** Harganya: draf dipasang per form |

## 5. Kebutuhan

Tanda: `[x]` selesai, `[ ]` belum.

### A. Sesi dan keamanan (dikerjakan lebih dulu)

- [x] **TK-A1** Logout memuat ulang halaman, sehingga seluruh isi memori hilang.
- [x] **TK-A2** Login juga memuat ulang halaman, sehingga sesi yang habis tidak meninggalkan data untuk akun berikutnya.
- [x] **TK-A3** Logout atau ganti akun di satu tab browser berlaku untuk tab browser lain, tanpa bisa ditahan oleh peringatan "tinggalkan halaman?".
- [x] **TK-A4** Tombol Kembali sesudah logout tidak menampilkan halaman lama.
- [x] **TK-A5** Isi `sessionStorage` milik aplikasi dihapus saat logout dan saat akun lain masuk. Akun yang sama menemukan drafnya kembali sesudah sesi habis.

### B. Kecepatan dasar (dikerjakan lebih dulu)

- [x] **TK-B1** Jeda skeleton buatan dihapus. Skeleton tampil selama data memang belum datang.
- [x] **TK-B2** Skeleton baru terlihat sesudah 150 ms, supaya data yang datang cepat tidak berkedip.
- [x] **TK-B3** Setiap modul punya `loading.tsx`, supaya klik langsung ditanggapi dan kerangka halaman bisa dimuat lebih dulu.

### C. Bilah tab

- [x] **TK-C1** Satu tab per modul dan satu tab per pasien. Halaman kunjungan pasien berada di tab pasiennya.
- [x] **TK-C2** Tab mengingat halaman terakhirnya, termasuk saringan yang ada di alamat.
- [x] **TK-C3** Paling banyak 8 tab. Tab ke-9 menggantikan tab yang paling lama tidak dibuka dan tidak punya draf. Tab yang punya draf tidak pernah ditutup otomatis.
- [x] **TK-C4** Menutup tab yang punya draf meminta konfirmasi.
- [x] **TK-C5** Bilah tampil di halaman modul dan di halaman pasien.
- [x] **TK-C6** Bisa dipakai dengan keyboard dan pembaca layar. Tab adalah tautan, jadi Ctrl+klik tetap membuka tab browser baru.
- [x] **TK-C7** Sesudah halaman dimuat ulang, daftar tab kembali dari `sessionStorage` tanpa nama pasien.

### D. Draf

- [x] **TK-D1** Satu tempat simpan draf untuk semua form, hanya di memori.
- [x] **TK-D2** Tab yang punya draf diberi tanda dengan teks untuk pembaca layar.
- [x] **TK-D3** Browser memperingatkan sebelum halaman ditutup atau dimuat ulang selama ada draf.
- [x] **TK-D4** Form loket memakai draf: Pasien Baru, Daftarkan Kunjungan, Ubah Data, Ubah Penjamin (termasuk Terbitkan SEP), Surat Rujukan.
- [x] **TK-D5** Form yang drafnya dipulihkan memberi tahu petugas dan menyediakan tombol mulai dari awal.
- [x] **TK-D6** Tujuh penyimpan draf lama dipindahkan ke tempat yang sama: CPPT, Informed Consent, Pemeriksaan Fisik, Implementasi, Rujukan Keluar, Data Kecelakaan, dan Update SEP.
- [x] **TK-D7** Sesi yang habis saat halaman terbuka meminta password di tempat. Sesudah masuk, permintaan yang tertunda dilanjutkan dan isian tetap ada.
- [x] **TK-D8** Draf milik kunjungan yang dibatalkan dibuang.
- [x] **TK-D9** Menu rekam medis dan tab detail kunjungan menandai form yang isiannya belum disimpan. Konfirmasi buang menyebut pasiennya.
- [x] **TK-D10** Isian yang tertahan di kunjungan yang sudah selesai disebut di atas halaman dan bisa dibuang dari sana.

### E. Data terakhir

- [ ] **TK-E1** Antrean list, daftar pasien, dan dasbor pasien menampilkan data terakhir seketika, lalu memperbaruinya di belakang. (Dasbor pasien selesai di tahap 3.)
- [x] **TK-E2** Data yang diingat dibatasi jumlah dan umurnya: 8 pasien, 10 menit sejak diterima dari server.
- [x] **TK-E3** Data yang gagal diperbarui diberi pemberitahuan, dan pendaftaran kunjungan menunggu data terbaru.

### F. Jumlah menunggu

- [ ] **TK-F1** Tab Antrean menampilkan jumlah pasien yang menunggu di loket petugas, lewat satu permintaan ringan yang berhenti saat jendela tidak terlihat.

## 6. Rancangan teknis

| Bagian | Letak | Isi |
|---|---|---|
| Aturan tab | `src/lib/tab-kerja/` | Fungsi murni: buka, tutup, pindah, batas jumlah, pengenal tab dari alamat. Diuji tanpa React |
| Penyimpan tab | `src/lib/tab-kerja/` | `useSyncExternalStore`, menulis pengenal dan alamat ke `sessionStorage` |
| Data terakhir | `src/lib/ingatan/`, `src/hooks/useMuatIngat.ts` | Ingatan di memori dengan batas jumlah dan umur. Umur dihitung dari jawaban server, bukan dari kunjungan terakhir |
| Penyimpan draf | `src/lib/draf/` | `Map` di memori, bertipe per form, terhubung ke tab pemilik dan pasien atau kunjungannya |
| Draf di form | `src/hooks/useIsianDraf.ts`, `src/hooks/useCatatDraf.ts` | Form sederhana memakai yang pertama. Form berlangkah memakai yang kedua bersama fungsi murni `isian*.ts` |
| Isian di atas data server | `src/lib/draf/gabungIsian.ts` | Menyimpan isian bersama data asalnya. Bila data server berubah, hanya isian yang diubah petugas yang dipasang di atas data terbaru |
| Pemilik draf | `src/contexts/PemilikDraf.ts` | Nama dan No. RM pasien yang disebut di konfirmasi buang |
| Tampilan draf | `src/components/shared/draf/` | Pemberitahuan lanjutan, tanda di tab (`TandaDrafTab`), catatan kunjungan terkunci (`DrafTerkunci`), dan konfirmasi buang |
| Penyegaran sesi | `src/lib/sesi/segarSesi.ts`, `masukLagi.ts` | Sesi disegarkan saat petugas aktif, satu permintaan untuk semua tab browser. Sesi yang habis membuka `DialogMasukLagi` |
| Akhir sesi | `src/lib/sesi/` | Pemuatan ulang, pemberitahuan antar tab browser, pembersihan `sessionStorage` |
| Bilah | `src/components/layout/tab-kerja/` | Komponen shadcn dengan `Link` di dalamnya |

Cara draf bekerja di setiap form:

- Menutup form dengan X atau Esc, atau pindah halaman, menyimpan isian. Tombol **Batal** membuangnya sesudah bertanya.
- Form yang dibuka lalu ditutup tanpa perubahan tidak membuat draf.
- Tanggal dan jam yang terisi otomatis, serta hasil cek kepesertaan BPJS, tidak dipakai lagi pada hari berikutnya.
- Draf Ubah Data, Data Kecelakaan, Update SEP, dan ubah catatan CPPT dipasang di atas data terbaru. Hanya isian yang memang diubah petugas yang terbawa, dan petugas diberi tahu bila datanya sudah berubah.
- Draf Update SEP hanya berlaku untuk nomor SEP yang sama. SEP yang dibatalkan atau diganti membuang drafnya.
- Draf rekam medis di kunjungan yang sudah selesai tetap ditahan, karena kunjungan bisa dibuka kembali. Petugas bisa membuangnya dari catatan di atas halaman.

Bilah dipasang di `ModuleLayout` dan di `src/app/ehis-registration/(fullpage)/layout.tsx`. Isinya berasal dari penyimpan di luar React, jadi pindah modul tidak menghapusnya dan perubahan tab tidak merender ulang isi halaman.

Pengenal tab:

| Tab | Pengenal | Alamat yang diingat |
|---|---|---|
| Modul | `modul:antrian` | `/ehis-antrian/antrean?tanggal=…` |
| Pasien | `pasien:<id di alamat>` | `/ehis-registration/pasien/<id>/kunjungan/<id>` |

## 7. Keamanan dan privasi

- Draf berisi data pasien, jadi tidak ditulis ke `localStorage`, `sessionStorage`, maupun IndexedDB (ASVS 5.0 butir 14.3.3).
- `sessionStorage` hanya memuat pengenal tab dan alamat. Nama pasien tidak ikut.
- Alamat yang dibaca kembali dari `sessionStorage` diperiksa: harus alamat dalam aplikasi dan milik modul yang dikenal.
- Dialog masuk di tempat hanya menerima akun yang sama, dan menutupi halaman di belakangnya. Akun lain harus keluar dulu, dan itu membuang seluruh draf.
- Hak akses tetap dijaga server. Tab ke modul yang izinnya dicabut tidak ditampilkan, dan halamannya tetap ditolak server.
- Draf Ubah Data, Update SEP, Data Kecelakaan, dan perubahan CPPT tetap melewati pemeriksaan versi di server, jadi tidak menimpa perubahan petugas lain.

## 8. Tahapan

| Tahap | Isi | Kebutuhan |
|---|---|---|
| 1 | Sesi bersih saat ganti petugas | A |
| 2 | Kecepatan dasar | B |
| 3 | Aturan tab, penyimpan, dan bilah. Data terakhir untuk dasbor pasien | C1, C2, C5–C7, E2, E3 |
| 4a | Draf untuk form loket, masuk lagi di tempat | C3, C4, D1–D5, D7, D8 |
| 4b | Tujuh penyimpan draf lama dipindahkan, tanda per form, dan isian di kunjungan terkunci | D6, D9, D10 |
| 5 | Data terakhir untuk Antrean list dan daftar pasien, jumlah menunggu | E1, F |
| 6 | Kasir, farmasi, lalu rekam medis | Sesudah loket dinilai nyaman dan hasil ukur memenuhi batas |

Untuk rekam medis, uji acak pada 3.356 tenaga kesehatan menemukan tingkat order salah pasien yang mirip antara 1 dan paling banyak 4 rekam medis terbuka. Penelitinya mengingatkan hasil itu belum meyakinkan, karena kebanyakan order dibuat saat hanya satu rekam medis terbuka. Tahap 6 wajib menampilkan nama dan No. RM di tab maupun di kepala halaman.

## 9. Celah yang ditemukan

| Kode | Celah | Dampak | Keadaan |
|---|---|---|---|
| TK-G1 | Draf dan data di memori bertahan sesudah logout | Petugas berikutnya bisa melihat dan menyimpan draf orang lain atas namanya sendiri | Selesai, tahap 1 |
| TK-G2 | Sesi habis lalu login akun lain tidak memuat ulang halaman | Sama dengan TK-G1 | Selesai, tahap 1 |
| TK-G3 | Tab browser lain tetap menyimpan data petugas sebelumnya | Layar menampilkan nama petugas lama, tetapi permintaannya memakai akun baru | Selesai, tahap 1 |
| TK-G4 | 37 halaman menahan tampilan 300–500 ms | Setiap pindah halaman terasa lambat | Selesai, tahap 2 |
| TK-G5 | Tidak ada `loading.tsx` | Klik tidak langsung ditanggapi, dan halaman tidak bisa dimuat lebih dulu | Selesai, tahap 2 |
| TK-G6 | Sesi habis saat form masih terbuka | Petugas harus login ulang dari halaman depan dan isiannya hilang. | Selesai, tahap 4 |
| TK-G7 | Notifikasi di bilah atas berisi data contoh dengan nama pasien, titik merahnya selalu menyala | Petugas melihat pemberitahuan yang tidak nyata | Belum |
| TK-G8 | Menu "Profil Saya" dan "Pengaturan" di bilah atas tidak melakukan apa pun | Tombol mati | Belum |
| TK-G9 | Logout yang gagal di server tidak diberitahukan | Petugas mengira sudah keluar, padahal sesinya masih hidup | Selesai, tahap 1 |
| TK-G10 | Kasir menampilkan "belum buka shift" selama data shift masih dimuat | Kasir bisa mencoba membuka shift kedua | Selesai, tahap 2 |
| TK-G11 | Kasir dan Daftar Tagihan diam saat server gagal: Kasir terlihat belum buka shift, Tagihan terlihat kosong | Petugas mengira tidak ada tagihan | Belum |
| TK-G12 | 16 halaman Master memuat data di server tanpa memeriksa izin menunya sendiri ([SG-20](SECURITY-GAP.md)) | Akun yang boleh membuka modul Master, misalnya Apoteker, bisa membaca daftar pengguna dan pegawai lewat alamat langsung | Selesai, tahap 2 |
| TK-G13 | Halaman pasien dan kunjungan menampilkan "tidak ditemukan" saat server gagal | Petugas bisa mendaftarkan pasien yang sebenarnya sudah ada | Selesai, tahap 3 |
| TK-G14 | Riwayat, tagihan, dan jadwal kontrol yang gagal dimuat terlihat kosong | Pasien tampak belum pernah berkunjung dan tidak punya tagihan | Selesai, tahap 3 |
| TK-G15 | Alamat `?antrean=` dan `?daftar=ranap` membuka ulang dialog pendaftaran setiap kali halaman dikunjungi | Dialog muncul lagi sesudah ditutup atau sesudah selesai mendaftar | Selesai, tahap 3 |
| TK-G16 | Tidak ada tautan lompat ke isi halaman | Pengguna keyboard melewati seluruh menu di setiap halaman | Selesai, tahap 3 |
| TK-G17 | Mapping Hub dan Pengguna mengirim data pegawai, dokter, dan tarif tanpa memeriksa izin masing-masing data. Menu Skala memakai izin triase, sedangkan API-nya memakai izin skala | Akun dengan izin sebagian bisa membaca data yang ditolak API | Selesai, tahap 3 |
| TK-G18 | Riwayat kunjungan dari server tidak membawa nama dokter dan ruangan. Dasbor pasien mencarinya sendiri: satu permintaan per dokter, seluruh pohon ruangan, dan daftar SPRI rumah sakit | Permintaan tambahan setiap kali dasbor dibuka | Belum, diusulkan bersama tahap 5 |
| TK-G19 | Sesudah halaman lain dimuat ulang, tab pasien tidak lagi membawa nomor antrean, karena parameter alamat tidak disimpan | Petugas perlu menekan Respon lagi di Antrean list | Belum |
| TK-G20 | Petugas yang diam lebih dari 30 menit dilempar ke halaman login saat membuka halaman, padahal sesinya masih berlaku | Isian hilang dan petugas login ulang tanpa perlu | Selesai, tahap 4 |
| TK-G21 | Dua tab browser yang menyegarkan sesi bersamaan dianggap pencurian token | Petugas keluar dari semua tab | Selesai, tahap 4 |
| TK-G22 | Tautan "Lihat Antrian" di Beranda Registrasi menuju halaman yang tidak ada | Tombol mati | Selesai, tahap 4 |
| TK-G23 | Logout membuang isian tanpa bertanya | Isian hilang karena salah klik | Selesai, tahap 4 |
| TK-G24 | Surat Rujukan, kontrol pasca ranap: pindah dari satu episode rawat inap ke yang lain lalu kembali meninggalkan diagnosa episode yang salah | SEP kontrol terkirim dengan diagnosa yang bukan miliknya | Selesai, tahap 4 |
| TK-G25 | Menutup dialog atau pindah halaman saat pendaftaran sedang dikirim memutus permintaannya | Kunjungan rawat inap bisa tersimpan sementara SPRI-nya masih terbuka dan bisa dipakai lagi | Selesai, tahap 4 |
| TK-G26 | Mengganti unit lalu kembali ke IGD mengosongkan isian lain, tetapi triase yang ditautkan tetap terpasang | Kunjungan tertaut ke triase yang tidak dipilih ulang petugas | Selesai, tahap 4 |
| TK-G27 | Membatalkan kunjungan memuat ulang seluruh halaman | Isian di semua tab lain ikut hilang | Selesai, tahap 4 |
| TK-G28 | Cek kepesertaan BPJS di Ubah Penjamin dan pendaftaran masih memakai jawaban tiruan di browser, padahal server sudah punya layanannya | Kelas dan status peserta di layar bukan data sebenarnya | Belum |
| TK-G29 | Data Kecelakaan dan Update SEP membuang isian tanpa memberi tahu bila data di server berubah. Update SEP yang ditolak karena versinya lama harus diketik ulang | Isian hilang tanpa disadari petugas | Selesai, tahap 4 |
| TK-G30 | Implementasi: tindakan yang sudah dicatat hilang saat diagnosa diganti, atau saat diagnosanya dihapus petugas lain. CPPT: perubahan catatan lama hilang saat pindah tab, dan Salin menimpa isian tanpa bertanya | Catatan harus diketik ulang | Selesai, tahap 4 |
| TK-G31 | Isian di kunjungan yang sudah selesai atau dibatalkan tidak bisa dilihat maupun dibuang, tetapi browser terus menahan penutupan halaman | Petugas tidak tahu isian mana yang ditahan | Selesai, tahap 4 |
| TK-G32 | Selesaikan Kunjungan tidak memberi tahu bila masih ada isian rekam medis yang belum disimpan | Catatan tertinggal di kunjungan yang sudah terkunci, dan harus dibuka kembali untuk menyimpannya | Selesai, `fix/keabsahan-rekam-medis`. Batal Selesai rawat jalan langsung mengunci tanpa dialog, jadi belum memberi tahu |
| TK-G33 | Tab rekam medis yang terkunci hanya diburamkan. Isiannya masih bisa dicapai dan diketik dengan keyboard | Petugas mengetik catatan yang pasti ditolak server | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G34 | Halaman rekam medis tidak punya bilah tab, dan tab EHIS Care kembali ke daftar pasien, bukan ke pasien yang sedang diisi | Klinisi mencari ulang pasiennya | Belum, tahap 6 |
| TK-G35 | Server tidak mengenali penyimpanan yang dikirim ulang untuk CPPT, Pemeriksaan Fisik, dan Implementasi. Pindah tab saat penyimpanan masih berjalan juga menampilkan lagi isiannya sebagai belum disimpan | Catatan yang sama bisa tersimpan dua kali | Selesai, `fix/keabsahan-rekam-medis`. Form yang dibuka lagi saat penyimpanannya masih berjalan tetap bertanda belum disimpan, tetapi menyimpannya lagi dalam 10 detik tidak membuat catatan kedua |
| TK-G36 | Data Kecelakaan dan perubahan catatan CPPT disimpan tanpa pemeriksaan versi | Petugas yang menyimpan terakhir menimpa perubahan petugas lain tanpa pemberitahuan. Untuk CPPT kini hanya mungkin dari dua layar akun yang sama, karena catatan hanya bisa diubah penulisnya | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G37 | Informed Consent: tanda tangan tetap berlaku saat tindakan, dokter, atau isi informasinya diubah sesudah ditandatangani. Hanya perubahan keputusan dan hubungan yang membatalkannya | Pasien tercatat menyetujui isi yang tidak dibacanya | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G38 | Kontrol pasca ranap: sesudah No. SEP yang diketik sendiri ditautkan, halaman yang dibuka ulang memilih rawat inap terakhir, bukan SEP yang tertaut | Memperbarui tautan bisa mengganti No. SEP-nya. Dialog konfirmasi masih menyebut nomornya | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G39 | Dua permintaan rujukan keluar yang tiba bersamaan sama-sama lolos pemeriksaan rujukan ganda, karena pemeriksaannya tidak mengunci kunjungan | Dua rujukan terbit di BPJS untuk pasien yang sama | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G40 | Form lain belum memakai penyimpan draf: Penunjang, koding dan konfigurasi E-Klaim, stok opname, penerimaan barang, dan ekspertise radiologi. Sebagian hanya bertahan selama halamannya terbuka | Isian hilang saat pindah halaman | Belum, tahap 6 |
| TK-G41 | Halaman rekam medis memuat sesi petugas dari browser, bukan dari server | Satu permintaan tambahan, dan nama petugas di form terlambat muncul | Belum |

Celah hak akses CPPT dan nama dokter penanda tangan sudah ditutup ([SG-22 dan SG-23](SECURITY-GAP.md)). Nama dokter yang masih teks bebas dicatat di SG-24.

## 10. Pertanyaan terbuka

1. Apakah 8 tab cukup untuk loket yang ramai?

## 11. Sumber

- [React: Activity](https://react.dev/reference/react/Activity)
- [Next.js: Preserving UI state](https://nextjs.org/docs/app/guides/preserving-ui-state)
- [web.dev: ukuran DOM dan interaktivitas](https://web.dev/articles/dom-size-and-interactivity)
- [Columbia University: uji acak jumlah rekam medis yang terbuka](https://www.cuimc.columbia.edu/news/do-electronic-health-records-cause-patient-mixups)
- [Trailblazer Community: batas tab yang dimuat di Salesforce](https://trailhead.salesforce.com/trailblazer-community/feed/0D54S00000NH3kvSAD)
