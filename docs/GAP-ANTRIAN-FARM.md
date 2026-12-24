# Celah antrean farmasi rawat jalan

Daftar celah di alur antrean farmasi: yang sudah ditutup beserta cara kerjanya sekarang, dan yang masih terbuka beserta usulannya. Untuk pengembang EHIS dan penanggung jawab alur farmasi rawat jalan.
Cara kerja lengkapnya ada di [BACKEND-ANTREAN.md](BACKEND-ANTREAN.md#antrean-farmasi).

Status 2026-12-24, branch `feat/antrean-farmasi-celah`: **12 dari 15 celah selesai**. Tiga sisanya menunggu keputusan rumah sakit (GF-07) dan akses sandbox BPJS (GF-18, GF-19). Lima celah kecil baru ditemukan saat mengerjakannya (GF-20 sampai GF-24).

## Daftar periksa

Selesai:

- [x] GF-05 Kunjungan kedua di hari yang sama
- [x] GF-06 Poliklinik yang belum diatur
- [x] GF-08 Pasien tidak ditemukan lewat nama
- [x] GF-09 Kode booking di struk belum bisa dipindai
- [x] GF-10 Struk hilang
- [x] GF-11 Nomor dari petugas tidak tercetak sendiri
- [x] GF-12 Pembatas percobaan hilang saat aplikasi dijalankan ulang
- [x] GF-13 Pasien tidak pernah mengambil nomor
- [x] GF-14 Pasien dipanggil tetapi tidak datang
- [x] GF-15 Beberapa depo rawat jalan
- [x] GF-16 Nomor farmasi tidak muncul di rekam medis yang sedang terbuka
- [x] GF-17 Resep yang dikembalikan membuat antrean tidak pernah selesai

Belum:

- [ ] GF-07 Resep ditebus keesokan harinya
- [ ] GF-18 Nomor farmasi belum dikirim ke BPJS
- [ ] GF-19 Nomor farmasi belum bisa diambil dari Mobile JKN
- [ ] GF-20 Kunjungan yang didaftarkan untuk tanggal lain tidak punya kode booking
- [ ] GF-21 Jumlah pasien di depan menghitung semua depo
- [ ] GF-22 Cetak otomatis di komputer farmasi hanya bisa diatur dari anjungan
- [ ] GF-23 Layar TV farmasi belum bisa disaring per depo
- [ ] GF-24 Data pasien tanpa tanggal lahir tidak bisa dicari di anjungan

## Alur yang berlaku

1. Pasien didaftarkan di loket atau anjungan dan menerima struk berisi nomor poli, **kode booking**, dan QR-nya.
2. Dokter memeriksa dan mengirim resep.
3. Di **anjungan farmasi** (`/ehis-antrian/apm/farmasi`) pasien memindai QR atau mengetik kode booking. Tanpa struk, pasien memakai nama, atau No. RM, NIK, atau nomor kartu BPJS. Keduanya disertai tanggal lahir.
4. Bila kunjungannya hari ini dan resepnya sudah dikirim, nomor `FA-001` terbit dan tercetak.
5. Petugas menelaah resep. Pasien yang resepnya sudah ditelaah bisa dipanggil ke loket yang melayani depo obatnya.
6. Pasien yang dipanggil tetapi tidak datang dilewati, dan dipanggil lagi sesudah pasien lain.
7. Resep terakhir diserahkan, antreannya selesai sendiri.

## Perlu keputusan

Empat hal ini dipilih saat fiturnya dibangun dan sudah berjalan. Farmasi dan manajemen perlu menyetujui atau menggantinya.

| Kode | Pilihan sekarang | Alasan | Bila ingin lain |
|---|---|---|---|
| GF-01 | Mencari dengan nama harus disertai tanggal lahir | Layar anjungan terbuka untuk umum. Dengan nama saja, siapa pun bisa melihat siapa yang berobat ke poli mana. Dua penanda identitas juga syarat Sasaran Keselamatan Pasien 1 | Nama saja, dengan akibat itu diterima rumah sakit |
| GF-02 | Nomor boleh diambil sebelum dokter menekan Selesaikan, asal resepnya sudah dikirim. Task 5 BPJS (selesai poli) dicatat saat nomor diambil | Pasien sering sudah keluar ruangan sebelum kunjungannya diselesaikan di sistem | Wajibkan kunjungan selesai lebih dulu. Pasien akan ditolak anjungan bila dokternya belum menyelesaikan |
| GF-03 | Panggil berikutnya hanya mengambil pasien yang resepnya sudah ditelaah, prioritas lebih dulu, lalu nomor terkecil | Pasien tidak dipanggil sebelum obatnya mulai disiapkan. Akibatnya `FA-005` bisa dipanggil sebelum `FA-003` | Urut nomor tanpa melihat telaah |
| GF-04 | Satu urutan `FA` untuk semua loket dan semua jenis resep | Mengikuti permintaan `FA-001`, `FA-002`, dan seterusnya | Awalan terpisah untuk racikan, yang lebih lama disiapkan |

## Celah yang masih terbuka

Tingkat: **S** petugas perlu langkah tambahan · **R** ketidaknyamanan kecil.

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-07 | S | Resep baru ditebus keesokan harinya | Kode booking ditolak karena bukan untuk hari ini. Obat diserahkan langsung dari Worklist resep | **Menunggu keputusan** berapa hari resep boleh ditebus. Sesudah itu nomor diterbitkan pada tanggal penebusan |
| GF-18 | S | `antrean/farmasi/add` (`nomorantrean`, `jenisresep`) belum dikirim ke BPJS | Peserta tidak melihat nomor farmasinya di Mobile JKN. Task 6 dan 7 tetap dikirim | **Menunggu sandbox Antrean RS.** Dikirim saat nomor `FA` terbit. Jenis resep racikan atau non-racikan diturunkan dari isi resep |
| GF-19 | S | `POST /antrean-farmasi` yang dipanggil Mobile JKN belum ada | Nomor farmasi belum bisa diambil dari ponsel | **Menunggu web service Mobile JKN** (`x-token`), yang belum ada untuk semua antrean. Isinya pembungkus tipis di atas [nomorFarmasiService](../src/lib/services/antrean/nomorFarmasiService.ts) |
| GF-20 | S | Kunjungan yang didaftarkan untuk tanggal selain hari ini tidak mendapat antrean | Pasiennya tidak punya nomor poli maupun kode booking pada hari kunjungan. Obat diserahkan langsung | Antrean dibuat berstatus Booked untuk tanggal itu, lalu pasien check-in di anjungan |
| GF-21 | R | Jumlah pasien di depan pada struk menghitung semua pasien farmasi yang menunggu | Bila loket dibagi per depo, angkanya lebih besar daripada antrean sebenarnya | Hitung hanya pasien yang resepnya di depo yang sama |
| GF-22 | R | Petugas farmasi yang menekan **Beri nomor** memakai pengaturan cetak otomatis dan lebar kertas dari peramban yang sama | Pengaturannya hanya bisa diubah dari Menu petugas di anjungan, dibuka di komputer itu | Pengaturan struk dipindah ke Pengaturan antrean |
| GF-23 | R | Layar TV farmasi menampilkan panggilan dari semua loket | Rumah sakit dengan beberapa ruang tunggu farmasi melihat panggilan depo lain | Pilihan depo per TV, sama seperti pilihan poli di layar poliklinik |
| GF-24 | R | Semua pencarian di anjungan memerlukan tanggal lahir | Pasien yang datanya tanpa tanggal lahir memakai kode booking, atau petugas menekan **Beri nomor** | Lengkapi tanggal lahir saat pendaftaran. Tidak perlu perubahan di anjungan |

## Celah yang sudah ditutup

Semua selesai 2026-12-24 di branch `feat/antrean-farmasi-celah`.

### Pasien yang tidak bisa mengambil nomor

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-05 | Satu pasien hanya punya satu antrean aktif per hari, jadi poli kedua tidak mendapat nomor | Tiap kunjungan rawat jalan punya nomor poli, kode booking, dan nomor farmasi sendiri. Pasien yang masih menunggu di satu poli mendaftar ke poli kedua lewat loket, karena anjungan menolaknya supaya tidak dipanggil di dua tempat. Pasien yang tinggal menunggu obat melihat nomornya beserta tombol **Daftar ke poliklinik lain** |
| GF-06 | Kunjungan ke poliklinik yang belum diatur tidak mendapat nomor | Poliklinik itu didaftarkan sendiri saat kunjungan pertamanya, dengan kode tiga huruf dari namanya. Statusnya belum aktif di anjungan sampai diaktifkan di Pengaturan → Poli. Task pasien BPJS ditahan sampai kode poli BPJS-nya diisi, lalu dikirim |
| GF-08 | Pasien yang namanya berbeda ejaan tidak ditemukan | Tombol kedua di anjungan mencari dengan No. RM, NIK, atau nomor kartu BPJS beserta tanggal lahir |

### Pemakaian anjungan

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-09 | Pasien mengetik 12 karakter | Struk pendaftaran memuat QR kode booking. Pemindai yang bekerja seperti papan ketik langsung mengisinya, dan mengirimnya bila pemindai diatur menambahkan Enter. Kodenya tetap tercetak sebagai teks |
| GF-10 | Struk hanya bisa dicetak dari layar hasil pendaftaran | **Struk Antrean** bisa dicetak ulang di tab Cetak Dokumen pada detail kunjungan |
| GF-11 | Nomor dari tombol **Beri nomor** dicetak dari tab Antrean | Tercetak langsung sesudah nomor terbit, kecuali cetak otomatis dimatikan |
| GF-12 | Hitungan percobaan hanya ada di memori aplikasi | Disimpan di database, jadi berlaku untuk semua proses dan bertahan saat aplikasi dijalankan ulang. Berlaku juga untuk anjungan pendaftaran |

### Pelayanan di farmasi

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-13 | Hanya terlihat sebagai penanda di kartu resep | Pasien yang resepnya masih berjalan tanpa nomor 30 menit sesudah pemeriksaan disorot di tab Antrean farmasi dan di Beranda Antrean |
| GF-14 | Pasien yang tidak datang tetap di daftar panggilan | Tombol **Lewati** di loket yang memanggil memindahkannya ke urutan paling belakang. Petugas masih bisa memanggilnya langsung bila pasiennya datang. Tidak ada task yang dikirim ke BPJS |
| GF-15 | Semua depo berbagi satu daftar panggil | Pos farmasi dipilihkan depo di Pengaturan → Pos dan loket. Loketnya hanya memanggil pasien yang obatnya disiapkan depo itu. Pos tanpa pilihan melayani semua depo. Pasien dengan obat di dua depo kembali ke daftar panggil depo kedua sesudah depo pertama selesai |
| GF-16 | Kepala rekam medis harus dimuat ulang | Halaman memeriksa nomornya tiap 30 detik selama pasien belum mengambil nomor, lalu berhenti |
| GF-17 | Resep rawat jalan tidak bisa dibatalkan dokter, dan resep yang dikembalikan menahan antrean | Dokter bisa membatalkan resep rawat jalan sampai farmasi menelaahnya, dan resep yang dikembalikan di semua unit. Antreannya selesai sendiri. Resep yang dikembalikan tidak lagi menahan antrean bila resep lain sudah diserahkan |

## Urutan yang disarankan

1. **GF-07**, begitu farmasi menetapkan masa tebus resep. Tidak bergantung pada pihak luar.
2. **GF-18**, bersama pengujian Antrean RS di sandbox BPJS.
3. **GF-19**, bersama web service Mobile JKN untuk antrean poli.
4. **GF-20** bila rumah sakit menerima pendaftaran untuk hari lain di loket.
5. **GF-21** dan **GF-23** hanya untuk rumah sakit dengan beberapa depo rawat jalan.

## Belum diuji

- Anjungan farmasi di mesin layar sentuh, pencetakan 58 dan 80 mm, dan pemindaian QR dari struk tercetak.
- Dua anjungan mengambil nomor pada saat bersamaan untuk pasien yang sama. Barisnya dikunci database dan angkanya unik per tanggal, tetapi belum dicoba dengan beban nyata.
