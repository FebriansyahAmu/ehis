# PRD — Tab kerja antar modul

Untuk pengembang EHIS dan penanggung jawab alur loket. Dokumen ini menjelaskan apa yang dibangun, batas performanya, dan urutan kerjanya.

| | |
|---|---|
| Status | Ditutup 2026-12-26. Tahap 1–6b, pencarian tagihan, kas shift, dan harga order di `main`. Celah keselamatan sesudahnya dikerjakan di `fix/tanggal-mar-dan-rujukan-lab` dan `feat/keamanan-obat-rawat-inap`. Tahap 6c dan 6d ditunda, dicatat di [Sisa celah](#sisa-celah) |
| Dibuat | 2026-12-25 |
| Pengguna | Petugas loket (Registrasi dan Antrean), kasir, apoteker, dokter, perawat, serta petugas laboratorium dan radiologi |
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

Hasil tahap 5 (2026-12-25), dengan cara yang sama:

| Ukuran | Hasil |
|---|---|
| Permintaan dari tab yang tidak dibuka | Satu setiap 30 detik (jumlah menunggu). 0 saat jendela tidak terlihat, petugas tidak membuka loket, tidak punya izin loket, atau tab Antrean ditutup |
| Kembali ke Antrean list dan daftar pasien dengan server lambat 1,5 detik | Isi, saringan, dan 50 baris yang tadi tampil langsung terlihat |
| Permintaan saat dasbor pasien dibuka | 5, tidak bertambah menurut jumlah dokter di riwayat |
| Skrip tambahan (gzip) | 1,7 kB, dimuat belakangan dan hanya untuk petugas yang punya izin loket |
| Memori sesudah 30 kali pindah tab | 6,5 MB menjadi 6,7 MB |

Hasil tahap 6a (2026-12-25), dengan cara yang sama:

| Ukuran | Hasil |
|---|---|
| Permintaan dari Kasir dan Farmasi yang tidak dibuka | 0 |
| Kembali ke Kasir, rincian tagihan, daftar resep, dan resep pasien dengan server lambat 1,2 detik | Isi, saringan, dan isian langsung terlihat |
| Skrip tambahan (gzip) | Bertambah 0,2 kB dari tahap 3 |
| Memori sesudah 30 kali pindah tab | 6,5 MB menjadi 6,7 MB |

Hasil tahap 6b (2026-12-25), dengan cara yang sama:

| Ukuran | Hasil |
|---|---|
| Permintaan dari dua rekam medis yang tidak dibuka, didiamkan 2,5 detik | 0 |
| Kembali ke rekam medis dengan server lambat 1,5 detik | Kepala pasien, menu terakhir, dan isian langsung terlihat |
| Memori sesudah 30 kali pindah antara dua rekam medis | 9,5 MB menjadi 9,9 MB |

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

- [x] **TK-E1** Antrean list, daftar pasien, dan dasbor pasien menampilkan data terakhir seketika, lalu memperbaruinya di belakang. Saringan, kata cari, dan jumlah baris yang tampil ikut kembali.
- [x] **TK-E2** Data yang diingat dibatasi jumlah dan umurnya: 8 pasien, 2 hari antrean, 1 daftar pasien, masing-masing 10 menit sejak diterima dari server.
- [x] **TK-E3** Data yang gagal diperbarui diberi pemberitahuan, dan pendaftaran kunjungan menunggu data terbaru.

### F. Jumlah menunggu

- [x] **TK-F1** Tab Antrean menampilkan jumlah pasien yang menunggu di loket petugas, lewat satu permintaan ringan setiap 30 detik. Permintaannya berhenti saat jendela tidak terlihat, saat petugas tidak membuka loket, dan saat halaman Antrean list terbuka karena halaman itu memuat datanya sendiri.

### G. Kasir dan farmasi (tahap 6a)

- [x] **TK-H1** Kasir, Daftar Tagihan, dan rincian tagihan menampilkan data terakhir seketika. Kegagalan server disebutkan, bukan terlihat sebagai "belum buka shift" atau daftar kosong.
- [x] **TK-H2** Isian pembayaran, pengembalian uang, deposit, dan tutup shift bertahan saat pindah tab, per tagihan dan per shift.
- [x] **TK-H3** Pembayaran yang diulang sesudah sambungan putus tercatat satu kali. Kasir diberi tahu bila transaksinya ternyata sudah masuk.
- [x] **TK-H4** Uang hanya diterima di shift yang masih buka dan milik kasir yang masuk. Pembayaran tidak bisa melebihi sisa tagihan.
- [x] **TK-H5** Telaah resep dan penyiapan obat bertahan saat pindah tab. Bila resepnya sudah diproses orang lain, isiannya disebut dan bisa dibuang.
- [x] **TK-H6** Tab resep menampilkan nama dan No. RM, sama dengan kepala halamannya. Paling banyak 4 tab klinis terbuka, dan tab yang punya isian tidak pernah ditutup otomatis.

### H. Rekam medis, laboratorium, dan radiologi (tahap 6b)

- [x] **TK-I1** Rekam medis IGD, rawat inap, dan rawat jalan, serta order laboratorium dan radiologi, terbuka di tab bernama pasien dan No. RM.
- [x] **TK-I2** Kembali ke tab pasien menampilkan data dan menu terakhirnya seketika, lalu memperbaruinya di belakang. Verifikasi identitas (SKP 1) tetap diminta lagi setiap kali pasien dibuka kembali.
- [x] **TK-I3** Kegagalan server disebut apa adanya dengan tombol Coba lagi, dan tidak pernah tampil sebagai "tidak ditemukan".
- [x] **TK-I4** Isian order lab, radiologi, resep, dan BMHP bertahan saat pindah menu, pasien, atau modul.
- [x] **TK-I5** Order yang dikirim ulang tersimpan satu kali. Bila server tidak menjawab, layar menyebut ordernya belum pasti tersimpan dan memuat ulang riwayatnya.
- [x] **TK-I6** Penerimaan sampel, hasil, dan validasi lab, serta verifikasi, akuisisi, laporan, dan kontras radiologi memakai draf. Isian yang tidak bisa disimpan lagi karena status ordernya berubah disebut dan bisa dibuang.

## 6. Rancangan teknis

| Bagian | Letak | Isi |
|---|---|---|
| Aturan tab | `src/lib/tab-kerja/` | Fungsi murni: buka, tutup, pindah, batas jumlah, pengenal tab dari alamat. Diuji tanpa React |
| Penyimpan tab | `src/lib/tab-kerja/` | `useSyncExternalStore`, menulis pengenal dan alamat ke `sessionStorage` |
| Data terakhir | `src/lib/ingatan/`, `src/hooks/useMuatIngat.ts` | Ingatan di memori dengan batas jumlah dan umur. Umur dihitung dari jawaban server, bukan dari kunjungan terakhir |
| Saringan terakhir | `src/hooks/useNilaiIngat.ts` | Saringan dan kata cari diingat saat halaman ditinggalkan |
| Jumlah menunggu | `GET /antrean/sesi/menunggu`, `src/components/layout/tab-kerja/MenungguLoket.tsx` | Server mencari loket yang dibuka petugas, lalu menghitung dengan syarat yang sama dengan **Panggil berikutnya**. Permintaannya tidak memperpanjang sesi (`tanpaPulihSesi`) |
| Penyimpan draf | `src/lib/draf/` | `Map` di memori, bertipe per form, terhubung ke tab pemilik dan pasien atau kunjungannya |
| Draf di form | `src/hooks/useIsianDraf.ts`, `src/hooks/useCatatDraf.ts` | Form sederhana memakai yang pertama. Form berlangkah memakai yang kedua bersama fungsi murni `isian*.ts` |
| Isian di atas data server | `src/lib/draf/gabungIsian.ts` | Menyimpan isian bersama data asalnya. Bila data server berubah, hanya isian yang diubah petugas yang dipasang di atas data terbaru |
| Pemilik draf | `src/contexts/PemilikDraf.ts` | Nama dan No. RM pasien yang disebut di konfirmasi buang |
| Tampilan draf | `src/components/shared/draf/` | Pemberitahuan lanjutan, tanda di tab (`TandaDrafTab`), catatan kunjungan terkunci (`DrafTerkunci`), dan konfirmasi buang |
| Penyegaran sesi | `src/lib/sesi/segarSesi.ts`, `masukLagi.ts` | Sesi disegarkan saat petugas aktif, satu permintaan untuk semua tab browser. Sesi yang habis membuka `DialogMasukLagi` |
| Rekam medis | `src/components/shared/rekam-medis/` | Satu pemuat dan satu bingkai untuk IGD, rawat inap, dan rawat jalan |
| Form order | `src/components/shared/medical-records/order/`, `src/components/shared/resep/useFormResep.ts` | Satu hook untuk isian, pengiriman, dan keadaan belum pasti di empat jenis order |
| Pengiriman yang berjalan | `src/lib/draf/pengiriman.ts`, `src/hooks/usePengiriman.ts` | Form yang dibuka lagi saat ordernya masih dikirim ikut menunggu, lalu ikut kosong |
| Order satu kali | `src/lib/services/order/simpanOrder.ts` | Nomor permintaan menjadi nomor order. Kiriman ulang mengembalikan order yang sudah ada |
| Simpan satu kali | `src/lib/draf/kirimPasti.ts`, `src/hooks/useKirimanTersimpan.ts`, `src/hooks/useKirimanMasuk.ts`, `src/lib/services/kiriman/simpanKiriman.ts` | Telaah, penyiapan obat, hasil lab, laporan, akuisisi, tindakan, dan kontras radiologi yang dikirim ulang mengembalikan baris yang sudah ada |
| Penanda hasil lab | `src/lib/lab/aturanHasil.ts`, `src/lib/services/lab/susunHasil.ts` | Satu aturan rujukan dan penanda untuk layar dan server. Yang disimpan selalu hitungan server |
| Harga order | `src/lib/services/tarif/` | Satu aturan kelas dan penjamin untuk layar order dan server |
| Akhir sesi | `src/lib/sesi/` | Pemuatan ulang, pemberitahuan antar tab browser, pembersihan `sessionStorage` |
| Bilah | `src/components/layout/tab-kerja/` | Komponen shadcn dengan `Link` di dalamnya |

Cara pembayaran bekerja:

- Kasir menyetujui pembayaran di dialog. Yang dikirim adalah nominal dan metode yang tertulis di dialog itu, walaupun data tagihannya berubah di belakang.
- Setiap pembayaran membawa nomor permintaan, dan server memakainya sebagai nomor baris. Kiriman ulang dengan nomor yang sama mengembalikan pembayaran yang sudah ada.
- Nomor yang sama dipakai selama isinya sama dan jumlah yang sudah dibayar belum berubah. Cicilan kedua dengan nominal yang sama mendapat nomor baru.
- Bila jawaban server hilang, dialog meminta kasir menekan tombolnya sekali lagi. Bila kasir menekan Kembali, tagihannya dimuat ulang. Pembayaran yang ternyata sudah masuk ditampilkan bersama kwitansinya, dan form bayarnya tidak tampil.
- Mencatat uang dan menutup shift mengunci baris shift yang sama, jadi tidak ada uang yang masuk ke shift sesudah laporannya dihitung.
- Nominal yang belum disentuh mengikuti sisa tagihan, saran deposit, atau kas yang diharapkan. Tombol Tutup Shift menunggu angka terbaru.

Cara pengiriman order bekerja:

- Setiap kiriman membawa nomor permintaan, dan server memakainya sebagai nomor order. Nomor yang sama hanya diterima untuk kunjungan dan akun yang sama.
- Isi yang sama dengan nomor yang sama mengembalikan order yang sudah ada. Isi yang diubah mendapat nomor baru.
- Bila order itu sudah dibatalkan, server menolak dan meminta petugas mengirim sekali lagi. Kiriman berikutnya menjadi order baru.
- Bila server tidak menjawab, isian tetap ada bersama dua pilihan: kirim lagi, atau **Sudah tersimpan, kosongkan** sesudah petugas melihat ordernya di riwayat.

Cara harga order ditentukan:

- Server mencari harga saat order dibuat. Harga di layar hanya perkiraan dan tidak ikut dikirim.
- Lab, radiologi, dan tindakan memakai Tarif Matrix. Obat dan BMHP memakai harga di master.
- Kelasnya mengikuti aturan tarif kamar: pasien titipan memakai hak kelasnya, pasien ICU memakai tarif ICU. Pasien rawat inap tanpa kelas memakai Kelas 3.
- Pasien BPJS memakai tarif BPJS. Bila tarif itu belum diisi, dipakai tarif Umum.
- Rawat jalan memakai tarif Rawat Jalan. Bila belum diisi, lab dan radiologi memakai tarif IGD, sedangkan tindakan tertulis **Belum bertarif**.
- Nama dan kategori yang tercatat juga berasal dari katalog. Layanan atau obat yang sudah dihapus dari katalog ditolak dengan menyebut namanya.

Cara penyimpanan telaah dan hasil penunjang bekerja:

- Setiap penyimpanan membawa nomor permintaan, dan server memakainya sebagai nomor baris. Kiriman ulang dari akun yang sama mengembalikan baris itu, walaupun status ordernya sudah berubah.
- Bila server tidak menjawab, layar mengirim sekali lagi dengan sendirinya. Penolakan dari server tidak dikirim ulang.
- Bila datanya ternyata sudah masuk saat order dimuat ulang, isiannya dibersihkan. Perubahan yang dibuat sesudah pengiriman tetap ada, dan petugas diberi tahu bahwa bagian itu belum tersimpan.

Cara hasil lab diperiksa:

- Browser hanya mengirim nilai dan laporan nilai kritis. Nama parameter, rujukan, penanda, dan batas kritis diambil server dari Katalog Lab menurut jenis kelamin dan usia pasien.
- Hasil dengan nilai kritis yang belum dilaporkan ditolak dengan menyebut parameternya. Waktu lapor memakai jam server.
- Bila Katalog Lab berubah saat form terbuka, server menolak penyimpanan, lalu form memuat parameter terbaru. Nilai yang sudah diketik tetap ada.

Cara data terakhir bekerja:

- Antrean list yang dibuka lagi menampilkan data terakhir, lalu memuat ulang seluruhnya sekali. Loket yang baru ditambah di Pengaturan dan nama pasien yang baru dibetulkan ikut terbawa. Tombol panggil tetap diperiksa versinya di server, jadi data lama tidak bisa memanggil pasien yang sudah dipanggil petugas lain.
- Daftar pasien memuat ulang sebanyak baris yang tadi tampil, paling banyak 50 per permintaan.
- Dasbor pasien memakai empat permintaan per pasien: kunjungan, tagihan, jadwal kontrol, dan SPRI. Nama dokter dan ruangan sudah ikut dari server.
- Pendaftaran rawat inap dari SPRI menunggu data SPRI-nya, supaya dokter, nomor surat, dan diagnosanya terisi.

Cara draf bekerja di setiap form:

- Menutup form dengan X atau Esc, atau pindah halaman, menyimpan isian. Tombol **Batal** membuangnya sesudah bertanya.
- Form yang dibuka lalu ditutup tanpa perubahan tidak membuat draf.
- Tanggal dan jam yang terisi otomatis, serta hasil cek kepesertaan BPJS, tidak dipakai lagi pada hari berikutnya.
- Draf Ubah Data, Data Kecelakaan, Update SEP, dan ubah catatan CPPT dipasang di atas data terbaru. Hanya isian yang memang diubah petugas yang terbawa, dan petugas diberi tahu bila datanya sudah berubah.
- Draf Update SEP hanya berlaku untuk nomor SEP yang sama. SEP yang dibatalkan atau diganti membuang drafnya.
- Draf rekam medis di kunjungan yang sudah selesai tetap ditahan, karena kunjungan bisa dibuka kembali. Petugas bisa membuangnya dari catatan di atas halaman.

Bilah dipasang di `ModuleLayout` dan di `src/components/layout/LayarPenuh.tsx`, yang dipakai halaman penuh Registrasi dan EHIS Care. Isinya berasal dari penyimpan di luar React, jadi pindah modul tidak menghapusnya dan perubahan tab tidak merender ulang isi halaman.

Pengenal tab:

| Tab | Pengenal | Alamat yang diingat |
|---|---|---|
| Modul | `modul:antrian` | `/ehis-antrian/antrean?tanggal=…` |
| Pasien | `pasien:<id di alamat>` | `/ehis-registration/pasien/<id>/kunjungan/<id>` |
| Klinis | `klinis:<unit>/<id di alamat>` | `/ehis-care/farmasi/<id>` |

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
| 6a | Kasir dan farmasi | H |
| 6b | Tab untuk rekam medis IGD, rawat inap, dan rawat jalan. Draf untuk order, laboratorium, dan radiologi | I, TK-G34, TK-G41 |
| Sesudah 6b | Harga dan nama penanda tangan dari server, kiriman ulang telaah dan hasil penunjang, tanda vital, dan tren lab | TK-G82, G83, G85–G89 |
| Penutup | Kiriman ulang tindakan dan kontras, tanda vital tidak terisi sendiri, IWL dari pengukuran, penanda hasil lab dari server | TK-G90, G91, G93, G98, G99 |
| Sesudah penutup | Tanggal dan jadwal dosis MAR, rujukan lab menurut umur, hasil di luar jangkauan alat | TK-G100, G101, G102 |
| 6c, ditunda | Draf untuk form pengkajian rekam medis yang lain | TK-G84, Penunjang dari TK-G40 |
| 6d, ditunda | Draf untuk E-Klaim (koding, konfigurasi) dan Inventory (stok opname, penerimaan) | TK-G40 |

Untuk rekam medis, uji acak pada 3.356 tenaga kesehatan menemukan tingkat order salah pasien yang mirip antara 1 dan paling banyak 4 rekam medis terbuka. Penelitinya mengingatkan hasil itu belum meyakinkan, karena kebanyakan order dibuat saat hanya satu rekam medis terbuka. Karena itu nama dan No. RM tampil di tab maupun di kepala halaman, tab klinis dibatasi 4, dan identitas diverifikasi lagi setiap kali pasien dibuka kembali.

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
| TK-G11 | Kasir dan Daftar Tagihan diam saat server gagal: Kasir terlihat belum buka shift, Tagihan terlihat kosong | Petugas mengira tidak ada tagihan | Selesai, tahap 6a |
| TK-G12 | 16 halaman Master memuat data di server tanpa memeriksa izin menunya sendiri ([SG-20](SECURITY-GAP.md)) | Akun yang boleh membuka modul Master, misalnya Apoteker, bisa membaca daftar pengguna dan pegawai lewat alamat langsung | Selesai, tahap 2 |
| TK-G13 | Halaman pasien dan kunjungan menampilkan "tidak ditemukan" saat server gagal | Petugas bisa mendaftarkan pasien yang sebenarnya sudah ada | Selesai, tahap 3 |
| TK-G14 | Riwayat, tagihan, dan jadwal kontrol yang gagal dimuat terlihat kosong | Pasien tampak belum pernah berkunjung dan tidak punya tagihan | Selesai, tahap 3 |
| TK-G15 | Alamat `?antrean=` dan `?daftar=ranap` membuka ulang dialog pendaftaran setiap kali halaman dikunjungi | Dialog muncul lagi sesudah ditutup atau sesudah selesai mendaftar | Selesai, tahap 3 |
| TK-G16 | Tidak ada tautan lompat ke isi halaman | Pengguna keyboard melewati seluruh menu di setiap halaman | Selesai, tahap 3 |
| TK-G17 | Mapping Hub dan Pengguna mengirim data pegawai, dokter, dan tarif tanpa memeriksa izin masing-masing data. Menu Skala memakai izin triase, sedangkan API-nya memakai izin skala | Akun dengan izin sebagian bisa membaca data yang ditolak API | Selesai, tahap 3 |
| TK-G18 | Riwayat kunjungan dari server tidak membawa nama dokter dan ruangan. Dasbor pasien mencarinya sendiri: satu permintaan per dokter, seluruh pohon ruangan, dan daftar SPRI rumah sakit | Permintaan tambahan setiap kali dasbor dibuka | Selesai, tahap 5 |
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
| TK-G34 | Halaman rekam medis tidak punya bilah tab, dan tab EHIS Care kembali ke daftar pasien, bukan ke pasien yang sedang diisi | Klinisi mencari ulang pasiennya | Selesai, tahap 6a (farmasi) dan 6b (unit lain) |
| TK-G35 | Server tidak mengenali penyimpanan yang dikirim ulang untuk CPPT, Pemeriksaan Fisik, dan Implementasi. Pindah tab saat penyimpanan masih berjalan juga menampilkan lagi isiannya sebagai belum disimpan | Catatan yang sama bisa tersimpan dua kali | Selesai, `fix/keabsahan-rekam-medis`. Form yang dibuka lagi saat penyimpanannya masih berjalan tetap bertanda belum disimpan, tetapi menyimpannya lagi dalam 10 detik tidak membuat catatan kedua |
| TK-G36 | Data Kecelakaan dan perubahan catatan CPPT disimpan tanpa pemeriksaan versi | Petugas yang menyimpan terakhir menimpa perubahan petugas lain tanpa pemberitahuan. Untuk CPPT kini hanya mungkin dari dua layar akun yang sama, karena catatan hanya bisa diubah penulisnya | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G37 | Informed Consent: tanda tangan tetap berlaku saat tindakan, dokter, atau isi informasinya diubah sesudah ditandatangani. Hanya perubahan keputusan dan hubungan yang membatalkannya | Pasien tercatat menyetujui isi yang tidak dibacanya | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G38 | Kontrol pasca ranap: sesudah No. SEP yang diketik sendiri ditautkan, halaman yang dibuka ulang memilih rawat inap terakhir, bukan SEP yang tertaut | Memperbarui tautan bisa mengganti No. SEP-nya. Dialog konfirmasi masih menyebut nomornya | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G39 | Dua permintaan rujukan keluar yang tiba bersamaan sama-sama lolos pemeriksaan rujukan ganda, karena pemeriksaannya tidak mengunci kunjungan | Dua rujukan terbit di BPJS untuk pasien yang sama | Selesai, `fix/keabsahan-rekam-medis` |
| TK-G40 | Form lain belum memakai penyimpan draf: Penunjang, koding dan konfigurasi E-Klaim, stok opname, penerimaan barang, dan ekspertise radiologi. Sebagian hanya bertahan selama halamannya terbuka | Isian hilang saat pindah halaman | Radiologi selesai, tahap 6b. Sisanya ditunda (tahap 6c dan 6d) |
| TK-G41 | Halaman rekam medis memuat sesi petugas dari browser, bukan dari server | Satu permintaan tambahan, dan nama petugas di form terlambat muncul | Selesai, tahap 6a (farmasi) dan 6b (unit lain) |
| TK-G42 | Pilihan SPRI di Terbitkan SEP mengambil SPRI seluruh rumah sakit (paling banyak 200), lalu menyaringnya di browser | SPRI pasien bisa tidak muncul bila daftarnya panjang, dan data SPRI pasien lain ikut terkirim | Selesai, tahap 5 |
| TK-G43 | Cari NIK di daftar pasien yang gagal di server tampil sebagai "NIK belum terdaftar". Enter lalu membuka pendaftaran pasien baru, atau dasbor pasien dari pencarian sebelumnya | Pasien bisa terdaftar dua kali, atau petugas membuka pasien yang salah | Selesai, tahap 5 |
| TK-G44 | Dialog rawat inap dari SPRI bisa terbuka sebelum data SPRI-nya selesai dimuat | Dokter, No. SPRI, dan diagnosa tidak terisi, dan unitnya tidak terkunci | Selesai, tahap 5 |
| TK-G45 | Permintaan berkala di Antrean list dan halaman lain memperpanjang sesi tanpa ada yang bekerja ([SG-25](SECURITY-GAP.md)) | Komputer loket yang ditinggal tetap masuk sepanjang hari | Belum |
| TK-G46 | Posisi gulir tidak diingat saat kembali ke tab | Petugas menggulir ulang di daftar yang panjang | Belum |
| TK-G47 | Riwayat di dasbor pasien hanya memuat 50 kunjungan terakhir tanpa memberi tahu | Kunjungan lama pasien rutin terlihat tidak ada | Belum |
| TK-G48 | Pembayaran yang diulang sesudah sambungan putus membuat kwitansi kedua | Uang pasien tercatat dua kali | Selesai, tahap 6a |
| TK-G49 | Pembayaran diterima untuk shift yang sudah ditutup atau milik kasir lain, dan boleh melebihi sisa tagihan. Buka dan tutup shift yang gagal tidak memberi pesan | Laporan kas shift tidak cocok dengan uang di laci | Selesai, tahap 6a |
| TK-G50 | "Hari ini" di Beranda Billing, Kasir, dan Daftar Tagihan memakai tanggal UTC | Sebelum jam 07.00 WIB, pendapatan hari ini masih berisi hari kemarin | Selesai, tahap 6a |
| TK-G51 | Di komputer dengan tema Windows gelap, tulisan tanpa warna sendiri, termasuk label isian, tampil terang di atas putih | Label tidak terbaca di semua modul | Selesai, tahap 6a |
| TK-G52 | Penyesuaian tagihan yang ditolak karena bentrok, lalu disimpan ulang, menghapus perubahan petugas lain | Materai atau diskon hilang tanpa disadari | Selesai, tahap 6a |
| TK-G53 | Kasir, Deposit, dan Daftar Tagihan hanya mengenal 100 kunjungan terbaru, dan pencariannya menyaring yang 100 itu | Tagihan lama yang belum lunas tidak bisa ditemukan di kasir | Selesai. Pencarian, saringan, dan angka ringkasan dihitung server |
| TK-G54 | Farmasi: Monitoring Terapi, Pelaporan ESO, dan Masalah Terkait Obat tidak pernah tersimpan. Informasi Obat masih data contoh | Catatan apoteker hilang saat halaman ditutup | Selesai, `fix/catatan-klinis-tersimpan`, kecuali Informasi Obat (TK-G138). Pemantauan terapi, efek samping obat, dan masalah terkait obat tersimpan per kunjungan dengan nama akunnya, bisa ditindaklanjuti, dan hanya bisa dihapus penulisnya. Masalah obat dan efek samping juga masuk CPPT supaya terbaca dokter. Efek samping karena alergi menambah alergi pasien ([klinisService](../src/lib/services/farmasi/klinisService.ts)). Pelaporan mengikuti Peraturan BPOM 4/2026 |
| TK-G55 | Penyerahan narkotika dan psikotropika tidak diwajibkan cek ganda oleh server, dan nama petugas keduanya teks bebas ([SG-26](SECURITY-GAP.md)) | Penyerahan bisa tercatat tanpa petugas kedua yang nyata | Selesai, `feat/keamanan-obat-rawat-inap`. Petugas kedua dipilih dari data pegawai farmasi, tidak boleh sama dengan yang menyerahkan, dan server menolak penyerahan tanpanya. Golongan obat dibaca dari master Obat, bukan dari browser |
| TK-G56 | Tutup shift mengisi kas yang dihitung dengan jumlah yang diharapkan | Kasir bisa menutup shift tanpa menghitung | Selesai. Isiannya kosong, angka pembanding dan selisih tampil sesudah kasir selesai mengisi. Selisih wajib dijelaskan, diperiksa juga di server |
| TK-G57 | Membatalkan kwitansi dari shift yang sudah ditutup tidak mengubah laporan kas shift itu | Laporan setoran berbeda dengan daftar pembayaran | Selesai. Kwitansi dari shift yang sudah ditutup tidak bisa dibatalkan. Koreksinya transaksi baru di shift berjalan: Refund, atau Terima Pembayaran untuk refund yang keliru |
| TK-G58 | Dua permintaan buka shift yang tiba bersamaan dari akun yang sama sama-sama diterima | Satu kasir punya dua shift buka | Selesai. Database hanya menerima satu shift buka per akun dan satu per counter |
| TK-G59 | Tombol **Buat Tagihan** di Daftar Tagihan tidak melakukan apa pun | Tombol mati | Selesai. Tombol ini dan aksi lain yang tidak berfungsi (cetak massal, kirim klaim, empat dari lima menu baris) dihapus |
| TK-G60 | Diskon pada satu baris tagihan tetap mengurangi total di daftar walau order barisnya sudah dibatalkan. Rincian tagihan sudah benar | Total di daftar bisa lebih kecil daripada rincian, hanya untuk tagihan yang belum difinalisasi | Sebagian. Resep sudah benar (`feat/keamanan-obat-rawat-inap`), tindakan, lab, radiologi, dan BMHP belum. Perlu mencocokkan diskon dengan baris yang masih ada |
| TK-G61 | Angka ringkasan tagihan dihitung dari paling banyak 5.000 kunjungan terbaru yang cocok dengan saringan | Rumah sakit dengan kunjungan lebih banyak melihat angka bertanda **+** sampai memilih rentang tanggal | Belum. Perlu total per tagihan yang disimpan, bukan dihitung ulang |
| TK-G62 | Kas seharusnya di laci dikurangi semua refund, termasuk yang dikembalikan lewat transfer | Kasir yang menghitung dengan benar terlihat kelebihan uang | Selesai bersama TK-G56. Refund tunai dihitung dan disimpan sendiri |
| TK-G63 | Petugas dengan izin kasir bisa menutup shift milik kasir lain lewat API ([SG-27](SECURITY-GAP.md)) | Shift orang lain tertutup dengan hitungan kas yang salah | Selesai. Hanya pemilik shift |
| TK-G64 | Papan Kasir terus menampilkan kas yang seharusnya ada di laci selama shift berjalan | Kasir masih bisa menyalin angkanya saat menutup shift tanpa menghitung | Menunggu tinjauan. Perlu keputusan: disembunyikan dari kasir, atau dibiarkan |
| TK-G65 | Laporan Tutup Kas mencetak nama kasir sendiri sebagai **Supervisor / Verifikator**, karena yang disimpan adalah akun yang menutup shift | Laporan terlihat sudah diverifikasi padahal belum | Menunggu tinjauan. Perlu keputusan siapa yang memverifikasi |
| TK-G66 | Shift yang lupa ditutup menahan counter itu, dan hanya pemiliknya yang bisa menutup | Counter tidak bisa dipakai sampai kasirnya masuk lagi | Menunggu tinjauan. Perlu izin khusus supervisor |
| TK-G67 | **Saldo Wajib Disetor** di Laporan Tutup Kas memuat saldo awal, sedangkan saran di Catat Setoran tidak. Nominal setoran juga tidak dibatasi server | Laporan dan slip setoran bisa menyebut jumlah berbeda | Menunggu tinjauan. Perlu keputusan apakah saldo awal ikut disetor |
| TK-G68 | API pembayaran masih menerima uang tanpa shift. Layar Kasir selalu mengirim shift | Uang yang dicatat langsung lewat API tidak masuk laporan kas mana pun | Menunggu tinjauan. Cukup mewajibkan shift |
| TK-G69 | Petugas dengan izin kasir bisa membatalkan kwitansi di shift berjalan milik kasir lain | Uang yang seharusnya ada di laci kasir itu berubah tanpa ia ketahui | Menunggu tinjauan. Perlu keputusan: hanya pemilik shift, atau juga supervisor |
| TK-G70 | Nama kasir saat membuka shift dipilih bebas dari daftar, tidak harus pemilik akun | Dua akun bisa membuka shift atas nama kasir yang sama | Menunggu tinjauan |
| TK-G71 | Refund yang keliru dari shift tertutup tidak bisa dikoreksi bila uang pasien masih melebihi tagihannya, karena Terima Pembayaran menolak tagihan lunas | Jarang. Catatan uang pasien kurang dari yang sebenarnya | Menunggu tinjauan |
| TK-G72 | Order lab, radiologi, resep, dan BMHP yang dikirim ulang sesudah sambungan putus membuat order kedua | Pasien diperiksa atau diberi obat dua kali, dan tagihannya ganda | Selesai, tahap 6b |
| TK-G73 | Petugas yang hanya punya akses EHIS Care tidak pernah melihat bilah tab | Klinisi tidak bisa memakai tab kerja sama sekali | Selesai, tahap 6b |
| TK-G74 | Rekam medis yang gagal dimuat tampil sebagai "tidak ditemukan", dan judul halamannya menyebut hal yang sama untuk pasien yang ada. Validasi lab menyebut hasil "belum dientry" saat server gagal | Petugas mengira datanya hilang | Selesai, tahap 6b |
| TK-G75 | Entry hasil lab tetap terbuka tanpa nilai rujukan dan batas kritis bila daftar parameternya gagal dimuat | Nilai kritis tersimpan tanpa penanda | Selesai, tahap 6b. Entry menunggu daftar parameternya |
| TK-G76 | Tanda obat risiko tinggi (HAM) tidak ikut terkirim dari resep rawat inap dan rawat jalan | Farmasi tidak melihat tandanya | Selesai, tahap 6b. Server menentukannya dari master Obat. Order lama tidak diubah |
| TK-G77 | Obat yang sudah dipilih tetapi belum ditambahkan ke daftar tidak ikut terkirim, tanpa pemberitahuan | Obat tertinggal dari resep | Selesai, tahap 6b. Kiriman ditahan sampai obatnya ditambahkan atau dibatalkan |
| TK-G78 | Depo bawaan BMHP selalu Depo IGD, dan depo bawaan resep rawat jalan adalah depo rawat inap | Order masuk ke depo yang salah | Selesai, tahap 6b. Depo mengikuti unit pasien |
| TK-G79 | Resep dan BMHP yang gagal dikirim tidak memberi pesan. Form resep rawat inap dan rawat jalan terlihat bisa dikirim oleh akun tanpa izin | Petugas mengira ordernya terkirim | Selesai, tahap 6b |
| TK-G80 | Status order lab di layar petugas menimpa status dari server | Order terlihat berbeda di dua komputer | Selesai, tahap 6b |
| TK-G81 | Tombol **Simpan Draft** di order lab, radiologi, dan resep IGD tidak menyimpan apa pun | Petugas mengira isiannya aman | Selesai, tahap 6b. Tombolnya dihapus, isian bertahan sendiri |
| TK-G82 | Harga di order lab, radiologi, resep, dan BMHP diterima dari browser ([SG-28](SECURITY-GAP.md)) | Tagihan bisa berisi harga yang bukan tarif rumah sakit | Selesai, `fix/harga-order-server`. Termasuk harga Tindakan, dan kelas serta penjamin yang salah. Order lama tidak diubah |
| TK-G83 | Nama pembuat order dan penanda tangan resep dikirim browser, dan yang dikirim adalah nama DPJP ([SG-29](SECURITY-GAP.md)) | Resep yang ditulis dokter jaga tercatat ditandatangani DPJP | Selesai, `fix/harga-order-server`. Yang tercatat akun yang masuk. DPJP ditampilkan terpisah di order lab dan radiologi |
| TK-G84 | Sekitar 40 form rekam medis lain belum memakai penyimpan draf, antara lain Triase, TTV, Asesmen Awal, Diagnosa, Gizi, dan Serah Terima | Isian hilang saat pindah menu atau pindah pasien | Ditunda (tahap 6c) |
| TK-G85 | Kepala rekam medis menampilkan tanda vital 0 berwarna merah untuk pasien yang belum diukur | Terlihat seperti pasien kritis | Selesai, `fix/harga-order-server`. Tertulis **Belum diukur**, dan form menyebut isian yang masih kosong |
| TK-G86 | Tab Riwayat lab: cetak selain hasil pemeriksaan hanya memunculkan pesan "tersedia di versi berikutnya", dan grafik trennya memakai data contoh | Tren yang tampil bukan milik pasien | Selesai, `fix/harga-order-server`. Tren, pembanding hasil sebelumnya, lembar permintaan, dan catatan nilai kritis memakai data server |
| TK-G87 | Telaah resep, hasil lab, dan laporan radiologi yang jawabannya hilang ditolak saat dikirim lagi karena statusnya sudah berubah. Isiannya lalu tampil sebagai belum disimpan | Petugas ragu apakah datanya sudah masuk | Selesai, `fix/harga-order-server`. Kiriman ulang dikenali server dan dianggap berhasil |
| TK-G88 | Layar Validasi lab gagal dibuka sejak tahap 6b, karena baris Analis memakai nama yang sudah dihapus | Hasil lab tidak bisa divalidasi | Selesai, `fix/harga-order-server` |
| TK-G89 | Order lab dan resep sebelum pukul 07.00 WIB tampil bertanggal sehari sebelumnya. Lama layanan lab di kepala order selisih 7 jam, sampai bernilai negatif | Petugas salah membaca waktu order | Selesai, `fix/harga-order-server` |
| TK-G90 | Tambah Tindakan dan form kontras radiologi (skrining, pemberian, reaksi) tidak membawa nomor permintaan | Kiriman ulang sesudah sambungan putus menagih tindakan dua kali, atau mencatat reaksi alergi dua kali | Selesai, `fix/keamanan-catatan-klinis`. Selama server belum menjawab, jumlah dan pelaksana tindakan dikunci. Petugas hanya bisa menyimpan lagi atau membatalkan |
| TK-G91 | Form tanda vital terisi sendiri dengan hasil pengukuran sebelumnya | Angka lama tersimpan sebagai pengukuran baru bila petugas lupa mengubahnya | Selesai, `fix/keamanan-catatan-klinis`. Hanya berat dan tinggi badan yang dibawa dari pengukuran terakhir. Isian lain kosong dan wajib diisi |
| TK-G92 | Batas waspada dan kritis tanda vital di kepala rekam medis berbeda dengan batas di tab TTV | Angka yang sama bisa berwarna lain di dua tempat | Belum. Perlu satu tabel batas yang disetujui dokter |
| TK-G93 | Perhitungan IWL di tab Intake Output tidak membaca berat badan dan suhu dari pengukuran pasien | IWL pasien nyata selalu 0, jadi keseimbangan cairannya terlalu tinggi | Selesai, `fix/keamanan-catatan-klinis`. IWL dihitung dari berat dan suhu terakhir. Bila berat belum pernah diukur, tertulis **belum diketahui**, bukan 0 |
| TK-G94 | POCT dan Add-on lab hanya hidup di layar | Hasil dan pemeriksaan tambahannya tidak masuk rekam medis maupun tagihan | Selesai, `fix/catatan-klinis-tersimpan`. POCT dicatat dari tab Order Lab di ruangan, memakai rujukan dan tarif Katalog Lab, dan nilai kritisnya wajib dilaporkan ([poctService](../src/lib/services/lab/poctService.ts)). Pemeriksaan tambahan menjadi order bernomor sendiri dengan sampel asalnya. Batas umur sampel diperiksa server ([tambahanLabService](../src/lib/services/lab/tambahanLabService.ts)) |
| TK-G95 | Harga order tidak ikut berubah saat penjamin diganti sesudah order dibuat | Pasien yang pindah ke Umum bisa ditagih dengan tarif BPJS, atau sebaliknya | Belum. Perlu keputusan: hitung ulang, atau tetap seperti saat order |
| TK-G96 | Pencarian obat menampilkan daftar contoh bila formularium kosong atau gagal dimuat | Dokter memilih obat yang tidak ada di rumah sakit | Selesai, `fix/catatan-klinis-tersimpan`. Daftar contoh dihapus. Formularium yang kosong dan yang gagal dimuat punya pesan sendiri, dan yang gagal bisa dimuat ulang. Berlaku di resep, rekonsiliasi, obat pulang, dan alergi obat |
| TK-G97 | Nomor kontak dokter di resep dan BMHP tidak pernah terisi untuk pasien nyata | Farmasi tidak bisa menghubungi dokter dari resepnya | Belum |
| TK-G98 | Mengubah pemeriksaan di Katalog Lab membuat ulang nomor semua parameternya | Hasil lama kehilangan tautan ke parameternya, termasuk kode LOINC untuk SATUSEHAT | Selesai, `fix/keamanan-catatan-klinis`. Parameter yang namanya tetap mempertahankan nomornya. Hasil yang sudah terlepas sebelumnya tidak diperbaiki |
| TK-G99 | Penanda hasil lab (normal, tinggi, rendah, kritis) dan nilai rujukannya diterima dari browser, dan server tidak memeriksa apakah nilai kritis sudah dilaporkan ([SG-30](SECURITY-GAP.md)) | Hasil kritis bisa tersimpan sebagai normal | Selesai, `fix/keamanan-catatan-klinis` |
| TK-G100 | Pemberian obat (MAR) memakai tanggal UTC. Pemberian antara pukul 00.00 dan 07.00 WIB tercatat pada tanggal sebelumnya ([MARTab](../src/components/shared/medical-records/MARTab.tsx), [marShared](../src/components/shared/medical-records/mar/marShared.ts)) | Dosis shift malam tampil di hari yang salah, dan perawat bisa mengira dosis hari ini belum diberikan | Selesai, `fix/tanggal-mar-dan-rujukan-lab`. Satu catatan = satu jadwal dosis. Shift malam memakai tanggal mulainya, dan jam sesudah tengah malam tertulis dengan tanggal berikutnya. Yang terlambat bisa dicatat sampai 24 jam sesudah shift berakhir. Dosis yang sudah dicatat perawat lain ditolak, dan hanya bisa diubah dari catatannya. Pola tanggal yang sama di form lain dicatat di [TECH_DEBT](../TECH_DEBT.md), "Zona waktu input jam" |
| TK-G101 | Katalog Lab tidak punya rujukan menurut usia. Ke-88 parameternya hanya dibedakan menurut jenis kelamin | Hasil anak dan bayi dinilai dengan rujukan dewasa, termasuk batas kritisnya | Aplikasi selesai, `fix/tanggal-mar-dan-rujukan-lab`. Katalog Lab menerima rujukan dan batas kritis per umur (hari, bulan, tahun). Anak yang masih dinilai dengan rujukan dewasa ditandai **(dewasa)**. Isinya menunggu persetujuan dokter Patologi Klinik: [usulan nilai rujukan anak](USULAN-RUJUKAN-LAB-ANAK.md) |
| TK-G102 | Hasil berupa tanda lebih atau kurang dari alat, misalnya **>500** atau **<20**, tidak diberi penanda | Nilai di luar jangkauan alat bisa kritis tetapi tidak diminta laporannya | Selesai, `fix/tanggal-mar-dan-rujukan-lab`. **>500**, **<20**, **HI**, **LO**, dan rentang seperti **5-10** dinilai. Bila hasilnya bisa mencapai batas kritis, laporannya diminta. Hasil tanpa rujukan tidak lagi disebut normal |
| TK-G103 | Simpan tanda vital dan entri cairan (intake output) tidak membawa nomor permintaan | Kiriman ulang sesudah sambungan putus mencatat pengukuran atau volume dua kali, dan keseimbangan cairan ikut salah | Selesai, `fix/catatan-klinis-tersimpan`. Tanda vital, cairan, evaluasi, dan serah terima membawa nomor permintaan. Kiriman ulang mengembalikan catatan yang sama |
| TK-G104 | IWL yang diisi manual hanya berlaku selama tab terbuka, dan tidak dipakai di Riwayat | Keseimbangan cairan di Ringkasan dan Riwayat bisa berbeda | Selesai, `fix/catatan-klinis-tersimpan`. IWL manual disimpan per hari dinas dengan nama petugasnya. Ringkasan dan Riwayat memakai satu hitungan ([balans](../src/lib/cairan/balans.ts)), dan IWL hari berjalan dihitung menurut jam yang sudah lewat |
| TK-G105 | Bila data cairan gagal dimuat, petugas hanya melihat pesan singkat lalu daftar kosong | Cairan yang sudah dicatat terlihat belum dicatat | Selesai, `fix/catatan-klinis-tersimpan`. Gagal muat tampil sebagai galat dengan tombol Coba lagi, dan formnya ditahan sampai datanya terbaca |
| TK-G106 | Dokter tidak bisa menghentikan obat rawat inap yang resepnya sudah ditelaah. Tombol di Riwayat hanya membatalkan resep yang belum ditelaah | Obat yang sudah dihentikan tetap diminta di MAR sampai pasien pulang | Selesai, `feat/keamanan-obat-rawat-inap`. Dokter menghentikan per obat dari daftar **Obat berjalan**, dengan alasan. MAR berhenti memintanya sejak jam itu dan menyebut siapa yang menghentikan. Pemberian yang terlanjur terjadi sesudahnya tetap bisa dicatat, asal kejadiannya ditulis |
| TK-G107 | Jam shift berbeda di tiap modul: MAR 07.00, 15.00, 22.00, implementasi keperawatan 06.00, 14.00, 21.00. Pengaturan shift di Profil RS tidak dibaca keduanya | Catatan pukul 06.30 masuk shift Malam di MAR, tetapi shift Pagi di implementasi keperawatan | Selesai, `fix/catatan-klinis-tersimpan`. Jam shift hanya dari Profil RS ([jamShift](../src/lib/shift/jamShift.ts)), dipakai MAR, implementasi dan evaluasi keperawatan, cairan, serta serah terima. Bawaannya 07.00, 14.00, dan 21.00. Shift ditentukan server dari waktu kejadiannya |
| TK-G108 | Verifikator kedua obat High Alert di MAR diketik bebas. Server hanya menolak nama yang sama dengan pencatat | Pengecekan dua perawat bisa ditulis tanpa orangnya ikut mengecek (mirip [SG-26](SECURITY-GAP.md)) | Selesai, `feat/keamanan-obat-rawat-inap`. Dipilih dari data pegawai, perawat ruangan di urutan atas. Bukti kehadirannya diselesaikan di TK-G118 |
| TK-G109 | Obat tampil di MAR sejak resep dibuat, sebelum Farmasi menyerahkannya | Perawat bisa mencatat pemberian obat yang belum diterima | Selesai, `feat/keamanan-obat-rawat-inap`. Obat yang belum diserahkan dikelompokkan sendiri beserta tahap Farmasinya. Bila sudah diberikan dari troli emergensi atau stok ruangan, asal obatnya wajib dipilih |
| TK-G110 | Peringatan alergi saat Farmasi menelaah resep dibaca dari data contoh, jadi pasien nyata tidak pernah memunculkannya ([farmasiShared](../src/components/farmasi/farmasiShared.ts)) | Apoteker menyetujui obat yang pasiennya alergi, karena layarnya tidak memperingatkan | Selesai, `feat/keamanan-obat-rawat-inap`. Alergi dari semua kunjungan dan dari pendaftaran dikirim server bersama resep, lalu dicocokkan per obat menurut zat dan golongan ([cocokAlergi](../src/lib/alergi/cocokAlergi.ts)). Resep yang cocok tidak bisa disetujui tanpa alasan tertulis. Form resep dokter memakai pencocokan yang sama |
| TK-G111 | LASA, formularium, stok, dan harga di layar Farmasi berasal dari data contoh atau tebakan dari nama obat | Obat yang mirip nama atau kosong stoknya lolos tanpa tanda | Selesai, `feat/keamanan-obat-rawat-inap`. LASA, formularium, golongan, dan harga dari master Obat, stok dari depo resepnya. Pasangan LASA dikonfirmasi saat telaah dan saat obat disiapkan |
| TK-G112 | Nomor batch dan tanggal kedaluwarsa tidak dicatat saat narkotika dan psikotropika diserahkan | Catatan penyerahan tidak memenuhi Permenkes 5/2023 Pasal 86 ayat (2) huruf g | Selesai, `feat/keamanan-obat-rawat-inap`. Batch dan tanggal kedaluwarsa wajib untuk narkotika dan psikotropika. Usulannya dari Inventory, dan apoteker mencocokkan dengan kemasan. Batch yang sudah kedaluwarsa ditolak. Penerima tiap batch terlihat di kartu stok Register N/P |
| TK-G113 | Obat dari troli emergensi atau stok ruangan tidak mengurangi stok, tidak diminta gantinya, dan tidak ditagih bila resepnya lalu dihentikan atau dibatalkan | Troli kosong saat dibutuhkan, dan obat yang sudah dipakai tidak tertagih | Selesai, `feat/keamanan-obat-rawat-inap`. Pemberian dari troli mencatat jumlahnya. Farmasi mendapat daftar **Troli perlu diganti**, dan stok depo berkurang saat diganti. Yang ditagih adalah yang terbesar antara jumlah resep dan yang benar-benar dipakai ([troli](../src/lib/resep/troli.ts)) |
| TK-G114 | Sisa narkotika yang tidak habis dipakai tidak punya catatan pemusnahan dan saksi | Selisih narkotika tidak bisa dijelaskan saat pemeriksaan | Selesai, `feat/keamanan-obat-rawat-inap`. Saat narkotika atau psikotropika diberikan, perawat menulis habis atau ada sisa, jumlah sisa, dan cara membuangnya. Petugas kedua menjadi saksinya. Rekapnya ada di Register N/P |
| TK-G115 | Nama perawat yang menerima obat dari Farmasi tidak dicatat | Obat yang hilang antara depo dan ruangan tidak bisa ditelusuri | Selesai, `feat/keamanan-obat-rawat-inap`. Rawat inap wajib petugas ruangan dari data pegawai. IGD, rawat jalan, dan obat pulang bisa juga pasien atau keluarga dengan nama dan hubungannya |
| TK-G116 | Pengembalian obat tidak mengurangi tagihan dan tidak menambah stok | Pasien membayar obat yang sudah dikembalikan | Selesai, `feat/keamanan-obat-rawat-inap`. Farmasi menghitung ulang dan menilai kondisi tiap obat. Hanya yang baik yang kembali ke stok, ke batch asalnya, dan mengurangi tagihan. Tagihan yang sudah final harus dibuka dulu oleh kasir |
| TK-G117 | Perawat tidak bisa mencatat instruksi dokter lewat telepon untuk menghentikan obat | Obat tetap berjalan di MAR sampai dokternya membuka aplikasi | Selesai, `feat/keamanan-obat-rawat-inap`. Perawat mencatat instruksi lisan atau telepon beserta nama dokter dan tanda sudah dibacakan ulang. Obatnya langsung berhenti. Dokter yang disebut mengonfirmasi dari akunnya, juga sesudah pasien pulang. Lewat 24 jam disorot |
| TK-G118 | Petugas kedua dipilih dari daftar tanpa bukti ia ikut mengecek | Pengecekan ganda bisa ditulis satu orang | Selesai, `feat/keamanan-obat-rawat-inap`. Petugas kedua memasukkan kata sandi akunnya di layar yang sama. Buktinya berlaku 10 menit, sekali pakai, dan hanya untuk obat dan dosis itu ([buktiPetugas](../src/lib/auth/buktiPetugas.ts)) |
| TK-G119 | Obat yang melewati lama pemakaiannya, atau ada di dua resep yang sama-sama berjalan, tetap diminta di MAR | Antibiotik 3 hari diteruskan sampai hari ke-7, atau dosisnya ganda | Selesai, `feat/keamanan-obat-rawat-inap`. Antibiotik, narkotika, dan psikotropika berhenti sendiri di akhir lama pemakaiannya, dan dokter bisa memperpanjang 1–30 hari. Kelompoknya diatur di Profil RS, bagian Kebijakan obat. Obat yang sama di resep lain harus dipilih: ganti yang lama atau pakai keduanya |
| TK-G120 | Narkotika tidak bisa diserahkan bila hanya satu petugas farmasi yang terdaftar | Shift malam dengan satu apoteker tertahan, dan layarnya menjelaskan sebabnya | Selesai, `feat/keamanan-obat-rawat-inap`. Petugas farmasi tetap di urutan atas. Perawat, bidan, atau dokter bisa mendampingi, dengan kata sandinya sendiri |
| TK-G121 | Kreatinin dan eGFR tidak tampil saat telaah | Dosis obat yang dibuang lewat ginjal tidak disesuaikan | Selesai, `feat/keamanan-obat-rawat-inap`. eGFR (CKD-EPI 2021), klirens kreatinin, dan kreatinin terakhir tampil saat telaah dan saat dokter menulis resep, beserta acuan dosis dari Master Obat. Hasil yang lama, berubah cepat, atau di luar jangkauan alat disebut apa adanya. Nilai saat telaah ikut tersimpan ([fungsiGinjal](../src/lib/ginjal/fungsiGinjal.ts)) |
| TK-G122 | Pencocokan alergi hanya membaca nama. Ejaan lain dan nama dagang tidak dikenali, misalnya KCl dengan kalium klorida | Alergi yang ditulis dengan nama dagang bisa terlewat | Selesai, `feat/keamanan-obat-rawat-inap`. Alergi obat dipilih dari Master Obat, dan semua zat aktifnya ikut tersimpan. Nama yang belum dikenali meminta zat aktifnya. Alergi lama yang hanya berupa teks dikenali dari nama dagang, dan yang tidak dikenali ditandai supaya diperiksa sendiri ([kenaliAlergen](../src/lib/alergi/kenaliAlergen.ts)) |
| TK-G123 | Batch narkotika yang dipakai dari troli baru tercatat saat troli diganti, bukan saat dipakai | Batch yang diterima pasien dari troli hanya bisa diperkirakan | Selesai, `feat/keamanan-obat-rawat-inap`. Troli emergensi dan persediaan ruangan menjadi lokasi stok (jenis ruangan baru di Master Ruangan). Perawat memilih troli dan nomor batchnya saat mencatat pemberian, dan stok troli berkurang saat itu juga |
| TK-G124 | Penerima obat dipilih oleh Farmasi tanpa bukti dari penerimanya | Nama petugas ruangan bisa tertulis tanpa ia tahu | Selesai, `feat/keamanan-obat-rawat-inap`. Petugas ruangan yang menerima obat mengonfirmasi dengan PIN-nya di layar Farmasi. Pasien atau keluarga tetap dicatat dengan nama dan hubungannya |
| TK-G125 | Lima kali salah sandi saat konfirmasi mengunci akun rekan 15 menit | Rekan yang sesinya habis tidak bisa masuk lagi selama 15 menit | Selesai, `feat/keamanan-obat-rawat-inap`. Petugas kedua dan penerima memakai PIN 6 angka, bukan kata sandi. Lima kali salah mengunci PIN 15 menit dan sepuluh kali menghapusnya, sedangkan akunnya tetap bisa masuk. PIN dibuat dengan kata sandi akunnya, di menu akun atau saat pertama kali mengonfirmasi ([pinService](../src/lib/services/pin/pinService.ts)) |
| TK-G126 | Pengeluaran BMHP mengambil batch dengan kedaluwarsa terdekat, termasuk yang sudah lewat | Alat kesehatan kedaluwarsa tercatat keluar lebih dulu | Selesai, `feat/keamanan-obat-rawat-inap`. BMHP memakai penyaring yang sama dengan obat, juga transfer dan distribusi. Stok yang kurang disebut saat order diterima. Stok kedaluwarsa hanya berpindah bila batchnya dipilih |
| TK-G127 | Pengembalian obat tidak bisa mengurangi tagihan yang sudah final sampai kasir membukanya | Pengembalian tertahan di Farmasi bila tagihan sudah lunas | Selesai, `feat/keamanan-obat-rawat-inap`. Tagihan final tidak dibuka lagi. Server membuat nota koreksi bernomor yang tidak bisa diubah. Bila pasien sudah lunas, tagihannya berstatus Perlu dikembalikan dan Kasir mengisi refund sebesar kelebihannya ([koreksiTagihanService](../src/lib/services/billing/koreksiTagihanService.ts)) |
| TK-G128 | Pemberian dari troli yang dibetulkan sesudah troli diganti meninggalkan kelebihan obat di troli | Isi troli berbeda dengan catatan | Selesai, `feat/keamanan-obat-rawat-inap`. Farmasi melihat daftar isi troli yang berlebih, lalu memilih: diambil kembali ke depo, dikembalikan ke obat pasiennya, atau dicatat dipakai pasien lain ([isiTroliService](../src/lib/services/resep/isiTroliService.ts)) |
| TK-G129 | Belum ada layar untuk mencari pasien yang menerima satu nomor batch | Saat batch ditarik dari peredaran, pasiennya dicari manual | Selesai, `feat/keselamatan-order-obat`. Tab **Lacak batch** di Farmasi mencari obat dan BMHP menurut nomor batch, lalu menampilkan pasiennya, nomor telepon, jumlah, dan sisa stok yang perlu dipisahkan. Daftarnya bisa diunduh. Obat biasa ditandai perkiraan, karena nomornya tidak ditulis saat diserahkan ([lacakBatchService](../src/lib/services/farmasi/lacakBatchService.ts)) |
| TK-G130 | eGFR tidak dihitung untuk pasien di bawah 18 tahun | Dosis anak dengan ginjal yang menurun tidak diperingatkan | Menunggu tinjauan. Pakai rumus Schwartz atau CKiD U25, perlu tinggi badan. Menunggu persetujuan dokter anak dan Sp.PK |
| TK-G131 | Pasien atau keluarga yang menerima obat tidak menandatangani | Penyerahan ke keluarga hanya berupa nama yang ditulis Farmasi | Menunggu tinjauan. Pakai tanda tangan di layar seperti informed consent |
| TK-G132 | Acuan dosis ginjal di Master Obat masih kosong untuk semua obat | Telaah menampilkan eGFR, tetapi apoteker tetap mencari dosisnya di label | Menunggu tinjauan. Diisi Farmasi klinis di Katalog Obat, mulai dari antibiotik, metformin, enoksaparin, dan digoksin |
| TK-G133 | Tanggal kedaluwarsa yang diketik petugas tidak dibandingkan dengan tanggal batch yang sama di stok | Salah ketik tidak ketahuan, kecuali batch itu tercatat sudah lewat | Selesai, `feat/keselamatan-order-obat`. Bila bulan kedaluwarsanya berbeda, atau nomornya tidak ada di stok, petugas diperingatkan tanpa ditolak. Berlaku saat obat disiapkan, troli diisi, pemberian dari troli dicatat, dan barang diterima ([bagiBatch](../src/lib/inventory/bagiBatch.ts)) |
| TK-G134 | Lonceng pemberitahuan di kepala halaman masih berisi data contoh | Petugas bisa mengira hasil lab atau pasien IGD yang disebut di sana benar-benar ada | Menunggu tinjauan. Sembunyikan sampai sumber pemberitahuannya nyata |
| TK-G135 | Isi troli yang belum didaftarkan sebagai lokasi stok tidak tercatat batchnya saat dipakai | Register narkotika masih menyebut pasien pertama bila pemakaiannya dialihkan | Didaftarkan di Master Ruangan (jenis Troli emergensi atau Persediaan ruangan), lalu diisi lewat Transfer |
| TK-G136 | Jam shift di Profil RS berlaku juga untuk catatan lama | Bila jam shift diganti, dosis yang sudah diberikan tampak belum tercatat dan bisa dicatat dua kali | **Selesai** (2026-12-26). Satu dosis dikenali dari jam pemberian sebenarnya, bukan dari nama shift. Catatan lama tetap menyimpan shift aslinya, dan jam mulai shift dibatasi (Pagi 04.00 sampai 09.00, Malam mulai 16.00) |
| TK-G137 | Halaman Profil RS menampilkan data bawaan saat gagal dimuat | Menekan Simpan menimpa nama, alamat, dan jam shift rumah sakit dengan data bawaan | Selesai, `fix/catatan-klinis-tersimpan`. Halamannya menampilkan galat dan tidak bisa disimpan sampai datanya terbaca |
| TK-G138 | Informasi Obat (PIO) masih data contoh di browser | Pertanyaan dan jawaban apoteker hilang saat halaman dimuat ulang | Menunggu tinjauan. Perlu tabel sendiri, karena pertanyaannya tidak selalu tentang satu pasien |
| TK-G139 | Surat keterangan kematian belum bisa dicetak | Penyebab dan jam kematian sekarang tersimpan, tetapi suratnya masih dibuat di luar EHIS | Menunggu tinjauan. Perlu format RS dan nomor suratnya |
| TK-G140 | Bila daftar depo gagal dimuat, form resep memakai nama depo bawaan tanpa memberi tahu | Resep bisa dikirim ke depo yang tidak ada di rumah sakit | Selesai, `feat/keselamatan-order-obat`. Depo yang gagal dimuat tampil sebagai galat, dan resep serta BMHP tidak bisa dikirim sampai depo dipilih. Server menolak depo yang tidak aktif dan menulis sendiri namanya ([depoOrder](../src/lib/services/order/depoOrder.ts)) |
| TK-G141 | Batas umur sampel untuk pemeriksaan tambahan belum diisi di Katalog Lab, dan analisa gas darah belum ada di katalog | Pemeriksaan tambahan selalu meminta alasan, dan gas darah di ruangan belum bisa dicatat | Menunggu tinjauan. Diisi Laboratorium di Katalog Lab, tab Pemakaian |
| TK-G142 | Pemeriksaan tambahan yang keliru tidak bisa dibatalkan, sama seperti order lab lain yang sudah diterima | Pemeriksaan yang tidak jadi dikerjakan tetap ditagih | Menunggu tinjauan. Perlu alur batal atau tolak sampel di Laboratorium |
| TK-G143 | Efek samping obat hanya dicatat, belum dikirim ke e-MESO BPOM | Petugas mengisi laporan dua kali, lalu menulis nomornya di EHIS | Menunggu tinjauan. e-MESO belum punya API umum |
| TK-G144 | Nilai pemantauan terapi diketik apoteker, belum diambil dari hasil Lab dan tanda vital | Bisa berbeda dengan hasil aslinya karena salah ketik | Selesai, `feat/keselamatan-order-obat`. Hasil Lab, POCT, dan tanda vital terakhir ditawarkan di tiap isian. Nilai yang berbeda diperingatkan, dan asal nilainya ditentukan server ([hasilTerakhir](../src/lib/farmasi/klinis/hasilTerakhir.ts)) |
| TK-G145 | Catatan farmasi klinis hanya terbaca di kunjungan yang sama | Efek samping dari kunjungan lama hanya terlihat bila dicatat sebagai alergi | Selesai, `feat/keselamatan-order-obat`. Efek samping dari semua kunjungan tampil di Farmasi klinis, di telaah resep, dan di form resep dokter bila obatnya sama atau segolongan ([riwayatEfek](../src/lib/farmasi/klinis/riwayatEfek.ts)) |
| TK-G146 | Riwayat order lab menyembunyikan gagal muat. Radiologi, BMHP, dan Daftar Order juga | Order yang sudah dikirim terlihat belum ada, dan bisa dibuat dua kali | Selesai, `feat/keselamatan-order-obat`. Gagal muat tampil sebagai galat dengan tombol Coba lagi. Riwayat lab, radiologi, resep, dan BMHP memakai satu bingkai ([BingkaiRiwayat](../src/components/shared/medical-records/order/BingkaiRiwayat.tsx)) |
| TK-G147 | Batch yang ditarik masih bisa diserahkan, dan tetap diambil otomatis bila paling dekat kedaluwarsa | Pasien baru menerima obat yang sudah ditarik | Menunggu tinjauan. Beri status ditahan pada batch, supaya dilewati saat stok keluar. Sementara ini sisanya dipindahkan sendiri menurut daftar di Lacak batch |
| TK-G148 | Nomor batch obat biasa dan BMHP tidak ditulis saat diserahkan, hanya diperkirakan dari stok | Saat batch ditarik, sebagian pasien di daftar tidak menerimanya, dan sebagian yang menerima tidak ada di daftar | Menunggu tinjauan. Pindai kode 2D di kemasan saat obat disiapkan |
| TK-G149 | Fungsi ginjal hanya membaca kreatinin dari Laboratorium, bukan dari POCT | Kreatinin terbaru dari alat di ruangan tidak ikut dihitung di telaah | Menunggu tinjauan. Perlu keputusan Sp.PK apakah kreatinin POCT boleh dipakai untuk dosis |
| TK-G150 | Produksi urine, skor RASS, dan parameter lain di luar Lab dan tanda vital masih diketik di pemantauan terapi | Bisa berbeda dengan catatan cairan atau penilaian perawat | Menunggu tinjauan. Mulai dari produksi urine, karena sudah tercatat di Keseimbangan Cairan |
| TK-G151 | Bila batch yang sama masih ada di stok, tanggal kedaluwarsa di penerimaan baru tidak mengganti yang lama | Salah ketik di penerimaan pertama terbawa terus | Menunggu tinjauan. Petugas sudah diperingatkan. Perlu layar koreksi tanggal kedaluwarsa batch |

### Sisa celah

Pekerjaan tab kerja ditutup di sini. Yang tersisa, menurut dampaknya:

| Kelompok | Celah |
|---|---|
| Keselamatan pasien | **TK-G147**, **G132**, G101 (tinggal isi nilai anak), G130, G148, G149, G151 |
| Tagihan dan kepatuhan | TK-G131, G135, G139, G142, G143, G60, G61 |
| Menunggu keputusan | TK-G92 (batas tanda vital), G95 (harga saat penjamin diganti), dan G64–G71 |
| Draf form lain | TK-G84 (tahap 6c), G40 (tahap 6d) |
| Data belum nyata atau tidak lengkap | TK-G7, G28, G47, G97, G134, G138, G141, G150 |
| Kenyamanan dan sesi | TK-G8, G19, G45, G46 |

Celah hak akses CPPT dan nama dokter penanda tangan sudah ditutup ([SG-22 dan SG-23](SECURITY-GAP.md)). Nama dokter pemberi instruksi dan pemeriksa kematian juga ([SG-24](SECURITY-GAP.md)). TK-G130 sampai G151 menunggu tinjauan, kecuali yang bertanda selesai.

## 10. Pertanyaan terbuka

1. Apakah 8 tab cukup untuk loket yang ramai?

## 11. Sumber

- [React: Activity](https://react.dev/reference/react/Activity)
- [Next.js: Preserving UI state](https://nextjs.org/docs/app/guides/preserving-ui-state)
- [web.dev: ukuran DOM dan interaktivitas](https://web.dev/articles/dom-size-and-interactivity)
- [Columbia University: uji acak jumlah rekam medis yang terbuka](https://www.cuimc.columbia.edu/news/do-electronic-health-records-cause-patient-mixups)
- [Trailblazer Community: batas tab yang dimuat di Salesforce](https://trailhead.salesforce.com/trailblazer-community/feed/0D54S00000NH3kvSAD)
