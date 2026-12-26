# Celah antrean farmasi rawat jalan

Daftar celah di alur antrean farmasi: yang sudah ditutup beserta cara kerjanya sekarang, dan yang masih terbuka beserta usulannya. Untuk pengembang EHIS dan penanggung jawab alur farmasi rawat jalan.
Cara kerja lengkapnya ada di [BACKEND-ANTREAN.md](BACKEND-ANTREAN.md#antrean-farmasi).

Status 2026-12-26, branch `fix/catatan-klinis-tersimpan`: **32 dari 46 celah selesai**. Dari 14 sisanya, sepuluh menunggu keputusan rumah sakit atau akses BPJS, dan empat menunggu ditinjau (GF-47, GF-48, GF-49, dan GF-51). Kode GF-01 sampai GF-04 dan GF-34 adalah pilihan yang perlu disetujui, bukan celah.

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
- [x] GF-20 Kunjungan yang didaftarkan untuk tanggal lain tidak punya kode booking
- [x] GF-21 Jumlah pasien di depan menghitung semua depo
- [x] GF-22 Cetak otomatis di komputer farmasi hanya bisa diatur dari anjungan
- [x] GF-23 Layar TV farmasi belum bisa disaring per depo
- [x] GF-24 Data pasien tanpa tanggal lahir tidak bisa dicari di anjungan
- [x] GF-27 Booking yang pasiennya tidak datang tidak pernah ditutup
- [x] GF-28 Pasien booking yang tidak datang ke loket tidak bisa ditandai Tidak hadir
- [x] GF-29 Check-in ditolak selama kunjungan lain belum diselesaikan
- [x] GF-30 Belum ada daftar booking untuk hari berikutnya
- [x] GF-33 TV yang pos atau polinya sudah dihapus tampil kosong
- [x] GF-35 Worklist Rawat Jalan berhenti di 50 kunjungan
- [x] GF-37 Pembatalan tidak melihat semua catatan klinis
- [x] GF-38 Pembatalan di IGD dan rawat inap tidak memeriksa catatan klinis
- [x] GF-41 Jam selesai poli yang dikirim ke BPJS adalah jam tombolnya ditekan
- [x] GF-42 Pasien tanpa identitas tetap anonim sesudah datanya dilengkapi
- [x] GF-43 Nomor yang dibuat di loket tertulis dari anjungan
- [x] GF-44 Waktu selesai yang lebih awal dari jam pasien diterima tidak ditolak
- [x] GF-45 Daftar IGD dan rawat inap berhenti di 50 kunjungan
- [x] GF-46 Kunjungan yang sudah ada pembayarannya bisa dibatalkan
- [x] GF-50 Waktu keluar yang belum terjadi diterima dari tab Pasien Pulang

Belum, menunggu keputusan atau pihak luar:

- [ ] GF-07 Resep ditebus keesokan harinya
- [ ] GF-18 Nomor farmasi belum dikirim ke BPJS
- [ ] GF-19 Nomor farmasi belum bisa diambil dari Mobile JKN
- [ ] GF-25 Batas mendaftarkan kunjungan untuk hari lain
- [ ] GF-26 Kuota dan hari praktik dokter tidak terlihat saat memilih tanggal
- [ ] GF-31 Booking dari loket baru dikirim ke BPJS saat pasien check-in
- [ ] GF-32 QR dari Mobile JKN belum pernah dicoba
- [ ] GF-36 SEP tidak ikut terhapus di BPJS saat kunjungan dibatalkan
- [ ] GF-39 Petugas poli tidak bisa membatalkan pasien yang sudah dipanggil
- [ ] GF-40 Antrean yang obatnya tidak diambil tidak pernah ditutup

Belum, temuan baru yang menunggu ditinjau:

- [ ] GF-47 Task 5 tidak ikut berubah saat waktu keluar dikoreksi
- [ ] GF-48 Pasien tak dikenal yang ternyata sudah punya No. RM
- [ ] GF-49 Pasien tak dikenal yang ternyata warga negara asing
- [ ] GF-51 Pasien pulang sebelum petugas menekan Terima

## Alur yang berlaku

1. Pasien didaftarkan di loket atau anjungan dan menerima struk berisi nomor poli, **kode booking**, dan QR-nya. Kunjungan rawat jalan bisa didaftarkan untuk hari lain; struknya sudah bernomor poli untuk hari itu.
2. Pasien yang didaftarkan untuk hari lain **check-in** pada hari pemeriksaan, di anjungan pendaftaran atau lewat tombol **Hadir** di Antrean list. Sebelum itu poli belum bisa memanggilnya.
3. Dokter memeriksa dan mengirim resep.
4. Di **anjungan farmasi** (`/ehis-antrian/apm/farmasi`) pasien memindai QR dengan kamera anjungan atau pemindai, atau mengetik kode booking. Tanpa struk, pasien memakai nama, atau No. RM, NIK, atau nomor kartu BPJS. Keduanya disertai tanggal lahir.
5. Bila kunjungannya hari ini dan resepnya sudah dikirim, nomor `FA-001` terbit dan tercetak.
6. Petugas menelaah resep, lalu memanggil pasien ke loket yang melayani depo obatnya. Bila pasiennya belum mengambil nomor, telaah ditahan: petugas memberi nomor saat itu juga, atau menundanya. Panggilan dilakukan dari tab Antrean di halaman Farmasi.
7. Pasien yang dipanggil tetapi tidak datang dilewati, dan dipanggil lagi sesudah pasien lain.
8. Resep terakhir diserahkan, antreannya selesai sendiri.

Bila pasien tidak datang atau kunjungannya tertinggal:

- **Tidak datang pada hari pemeriksaan.** Sesudah harinya lewat, server menutup antreannya sebagai Tidak hadir dan membatalkan kunjungannya. Booking yang SEP-nya sudah terbit tidak ditutup sendiri, karena SEP-nya harus dihapus di V-Claim lebih dulu.
- **Tidak datang saat dipanggil di loket admisi.** Petugas menekan **Tidak hadir** di Antrean list, dan kunjungannya ikut dibatalkan.
- **Sudah diperiksa, tetapi dokter lupa menekan Selesaikan.** Kunjungannya muncul di tab **Belum selesai** pada halaman Rawat Jalan sejak hari berikutnya. Dokter membuka rekam medisnya, mengisi diagnosa utama, lalu menekan Selesaikan.
- **Sudah terdaftar di poli, tetapi tidak pernah dilayani.** Kunjungannya muncul di tab yang sama dan di Beranda pendaftaran, lalu dibatalkan petugas dengan alasan.

## Perlu keputusan

Hal ini dipilih saat fiturnya dibangun dan sudah berjalan. Farmasi, admisi, dan manajemen perlu menyetujui atau menggantinya.

| Kode | Pilihan sekarang | Alasan | Bila ingin lain |
|---|---|---|---|
| GF-01 | Mencari dengan nama harus disertai tanggal lahir | Layar anjungan terbuka untuk umum. Dengan nama saja, siapa pun bisa melihat siapa yang berobat ke poli mana. Dua penanda identitas juga syarat Sasaran Keselamatan Pasien 1 | Nama saja, dengan akibat itu diterima rumah sakit |
| GF-02 | Nomor boleh diambil sebelum dokter menekan Selesaikan, asal resepnya sudah dikirim. Task 5 BPJS (selesai poli) dicatat saat nomor diambil | Pasien sering sudah keluar ruangan sebelum kunjungannya diselesaikan di sistem | Wajibkan kunjungan selesai lebih dulu. Pasien akan ditolak anjungan bila dokternya belum menyelesaikan |
| GF-03 | **Panggil berikutnya** hanya mengambil pasien yang resepnya sudah ditelaah, prioritas lebih dulu, lalu nomor terkecil. Pasien yang resepnya belum ditelaah dipanggil satu per satu dengan tombol **Panggil lebih awal**, misalnya untuk menanyakan alergi | Pasien tidak dipanggil otomatis sebelum obatnya mulai disiapkan. Akibatnya `FA-005` bisa dipanggil sebelum `FA-003` | Urut nomor tanpa melihat telaah |
| GF-04 | Satu urutan `FA` untuk semua loket dan semua jenis resep | Mengikuti permintaan `FA-001`, `FA-002`, dan seterusnya | Awalan terpisah untuk racikan, yang lebih lama disiapkan |
| GF-25 | Kunjungan rawat jalan bisa didaftarkan paling jauh **90 hari** ke depan. IGD dan rawat inap hanya untuk hari ini | Cukup untuk kontrol tiga bulanan, dan salah ketik tahun tertolak | Satu angka di [mendatang.ts](../src/lib/kunjungan/mendatang.ts) |
| GF-34 | Telaah resep rawat jalan ditahan di layar bila pasiennya belum bernomor farmasi. Server tetap menerima telaahnya, dan **Telaah tanpa nomor** muncul hanya bila nomor gagal terbit atau akunnya tidak boleh memberi nomor | Pasien selalu bisa dipanggil saat obatnya siap, tetapi pelayanan obat tidak berhenti karena gangguan antrean | Server ikut menolak. Resep pasien tanpa nomor tidak bisa ditelaah sama sekali sampai nomornya terbit |

## Celah yang masih terbuka

Tingkat: **S** petugas perlu langkah tambahan · **R** ketidaknyamanan kecil.

### Menunggu keputusan atau pihak luar

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-07 | S | Resep baru ditebus keesokan harinya | Kode booking ditolak karena bukan untuk hari ini. Obat diserahkan langsung dari Worklist resep | **Menunggu keputusan** berapa hari resep boleh ditebus. Sesudah itu nomor diterbitkan pada tanggal penebusan |
| GF-18 | S | `antrean/farmasi/add` (`nomorantrean`, `jenisresep`) belum dikirim ke BPJS | Peserta tidak melihat nomor farmasinya di Mobile JKN. Task 6 dan 7 tetap dikirim | **Menunggu sandbox Antrean RS.** Dikirim saat nomor `FA` terbit. Jenis resep racikan atau non-racikan diturunkan dari isi resep |
| GF-19 | S | `POST /antrean-farmasi` yang dipanggil Mobile JKN belum ada | Nomor farmasi belum bisa diambil dari ponsel | **Menunggu web service Mobile JKN** (`x-token`), yang belum ada untuk semua antrean. Isinya pembungkus tipis di atas [nomorFarmasiService](../src/lib/services/antrean/nomorFarmasiService.ts) |
| GF-26 | S | Pendaftaran ke dokter yang tidak praktik pada tanggal itu ditolak dengan menyebut hari praktiknya, tetapi hari praktik dan sisa kuota tidak tampil saat memilih tanggal. Kuota juga tidak diperiksa di loket | Petugas bisa mendaftarkan melebihi kuota tanpa peringatan. Lihat jadwal di Pengaturan antrean → Jadwal | **Menunggu keputusan** apakah loket boleh melebihi kuota. Hari praktik dan sisa kuota ditampilkan di pilihan tanggal, dengan peringatan atau penolakan sesuai keputusan itu |
| GF-31 | S | Pengiriman ke BPJS dimulai dari task, sedangkan booking belum punya task | Booking yang dibuat di loket belum terlihat di Mobile JKN sampai pasiennya check-in | `antrean/add` dikirim begitu booking dibuat, dan `antrean/batal` bila dibatalkan |
| GF-32 | R | Isi QR yang ditampilkan Mobile JKN belum diketahui | Anjungan menerima QR yang isinya kode booking saja. QR lain ditolak dengan pesan, dan pasien mengetik kodenya | Uji dengan booking Mobile JKN yang sebenarnya. Bila isinya berbeda, cukup [kodeDariQr](../src/lib/antrean/apm/isian.ts) yang disesuaikan |
| GF-36 | S | Server belum punya sambungan hapus SEP (`SEP/2.0/delete`) | Kunjungan dibatalkan di EHIS, sedangkan SEP-nya tetap terbit di BPJS sampai petugas menghapusnya di V-Claim. Dialog pembatalan sudah mengingatkan. Karena itu juga booking ber-SEP tidak ditutup sendiri | **Menunggu sandbox V-Claim.** SEP dihapus lewat server lebih dulu, lalu kunjungannya dibatalkan. Booking ber-SEP kemudian bisa ikut ditutup sendiri |
| GF-39 | R | Dokter dan perawat hanya boleh membatalkan kunjungan yang belum dipanggil | Pasien yang sudah dipanggil ke poli lalu pulang harus dibatalkan petugas pendaftaran | **Menunggu keputusan** apakah poli boleh membatalkannya selama belum ada catatan klinis |
| GF-40 | R | Antrean yang sudah sampai di farmasi dan obatnya tidak diambil tetap terbuka | Resepnya tetap di Worklist resep, dan antreannya tidak pernah selesai | Ditutup bersama resepnya sesudah masa tebus lewat, jadi menunggu keputusan GF-07 |

### Temuan baru, belum dikerjakan

Ditemukan saat mengerjakan GF-35 sampai GF-44. GF-51 muncul karena aturan baru di GF-44. Yang lain sudah ada sebelumnya.

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-47 | R | Task 5 hanya dicatat sekali | Bila dokter membuka lagi kunjungannya dan memperbaiki waktu keluar, BPJS tetap memegang jam yang lama. Jamnya bisa dikoreksi di Monitoring | Task 5 yang belum terkirim ikut diperbarui, dan yang sudah terkirim ditawarkan untuk dikoreksi |
| GF-48 | S | Pasien yang didaftarkan tanpa identitas ternyata sudah punya No. RM | NIK-nya ditolak dengan menyebut nama dan No. RM pemiliknya, jadi rekam medisnya tetap terbagi dua | Fitur menggabungkan dua No. RM, dengan persetujuan petugas rekam medis |
| GF-49 | R | Tanda tak dikenal hanya lepas dengan NIK | Warga negara asing yang didaftarkan tanpa identitas tetap bertanda tak dikenal walaupun paspornya sudah ada | Nomor paspor diterima sebagai pengganti NIK |
| GF-51 | R | Waktu keluar paling awal adalah jam petugas menekan **Terima** | Bila **Terima** baru ditekan sesudah pasiennya pulang, jam keluar yang sebenarnya ditolak dan dokter memakai jam diterima. Waktu meninggal tidak terkena aturan ini | **Menunggu keputusan** apakah jam diterima boleh dikoreksi, dan oleh siapa |

## Celah yang sudah ditutup

### Branch `fix/catatan-klinis-tersimpan` (2026-12-26)

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-45 | Halaman IGD dan rawat inap memuat 50 kunjungan terbaru, jadi pasien yang paling lama dirawat tidak tampil | Halaman berikutnya ikut dimuat sampai 500 kunjungan, dan halaman memberi tahu bila masih ada yang belum tampil ([muatWorklistUnit](../src/lib/api/kunjungan.ts)) |
| GF-50 | Tab Pasien Pulang dan server menerima waktu keluar yang belum terjadi | Dialog Selesaikan, tab Pasien Pulang, dan server menolaknya dengan aturan yang sama. Jam keluar yang sama dengan jam sekarang diterima ([waktuSelesai](../src/lib/kunjungan/waktuSelesai.ts)) |

### Branch `feat/batal-kunjungan-berbayar` (2026-12-25)

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-46 | Kunjungan yang uang mukanya sudah diterima bisa dibatalkan, lalu hilang dari papan tagihan bersama uangnya | Kunjungan yang rekam medisnya sudah diisi atau uangnya masih dipegang rumah sakit tidak bisa dibatalkan. Sesudah seluruh uangnya dikembalikan di Kasir dan rekam medisnya memang kosong, kunjungannya bisa dibatalkan |

Aturan yang ikut berlaku ([halanganBatal](../src/lib/kunjungan/halanganBatal.ts), [uangPasien](../src/lib/billing/uangPasien.ts)):

- Dialog pembatalan langsung menyebut alasannya begitu dibuka: catatan apa saja yang sudah ada dan berapa uang yang diterima, dengan tautan **Buka tagihan** bagi yang boleh melihat tagihan. Tempat tidurnya tetap dipesan sampai kunjungannya benar-benar dibatalkan.
- Kunjungan yang sudah dibatalkan tidak menerima pembayaran baru.
- Refund dan pembatalan kwitansi tidak boleh melebihi uang yang masih dipegang.
- Pembayaran dan pembatalan yang terjadi bersamaan saling menunggu, dan yang belakangan memakai keadaan terbaru.
- **Tidak hadir** dan penutupan otomatis mengikuti aturan yang sama. Pasien yang sudah membayar tetapi tidak datang ditahan, dan kunjungannya tampil di daftar **Belum selesai** di loket dan Rawat Jalan.
- Kasir yang gagal mencatat pembayaran mendapat pesan. Bila servernya menolak, tertulis tidak tercatat beserta alasannya. Bila sambungannya putus, tertulis belum pasti tercatat supaya riwayatnya diperiksa dahulu.

Daftar "perlu dikembalikan" untuk kunjungan yang telanjur dibatalkan tidak dibuat: di database pengembangan tidak ada satu pun, dan kasus baru tidak bisa terjadi lagi.

### Branch `feat/antrean-celah-lanjutan` (2026-12-24)

#### Pembatalan kunjungan

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-37 | Hanya diagnosa, CPPT, tanda vital, tindakan, resep, lab, dan radiologi yang menahan pembatalan | Semua jenis catatan rekam medis menahannya, termasuk asesmen, asuhan keperawatan, pemeriksaan fisik, BMHP, dan surat. Daftarnya satu berkas ([tabelCatatan](../src/lib/dal/kunjungan/tabelCatatan.ts)), dan ujinya gagal bila ada tabel baru yang belum didaftarkan. Order yang sudah dibatalkan tidak lagi menahan. Triase saja juga tidak, supaya pasien yang pulang sebelum ditangani bisa dibatalkan |
| GF-38 | Tombol batal di IGD dan rawat inap memakai jalur lama, tanpa alasan dan tanpa pemeriksaan catatan klinis | IGD, rawat inap, dan rawat jalan memakai satu dialog dan satu endpoint. Alasannya wajib, dengan pilihan cepat menurut unitnya. Aksi `cancel` di `PATCH /kunjungan/:id/status` sudah dihapus. Yang boleh membatalkan tidak berubah |

#### Daftar pasien

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-35 | Worklist Rawat Jalan berhenti di 50 kunjungan terbaru, jadi pasien yang paling lama menunggu tidak tampil | Halaman berikutnya ikut dimuat sampai 500 kunjungan, dan halaman memberi tahu bila lebih dari itu. Kunjungan hari sebelumnya yang baru diselesaikan hari ini tetap tampil di daftar selesai |
| GF-43 | Nomor yang dibuat di loket tercatat dari **Kiosk APM** | Asalnya tercatat **Loket**, dan Antrean list menghitungnya terpisah dari anjungan. Nomor yang terbit sebelum perubahan ini tetap tertulis Kiosk APM, karena asalnya tidak bisa dibedakan lagi |

#### Waktu keluar dan identitas pasien

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-41 | Task 5 memakai jam dokter menekan Selesaikan | Task 5 memakai waktu keluar yang diisi dokter, selama letaknya sesudah task 4 |
| GF-44 | Waktu keluar sebelum pasien diterima tersimpan begitu saja | Dialog Selesaikan, tab Pasien Pulang, dan server menolaknya dengan menyebut jam pasien diterima. Berlaku untuk rawat jalan, IGD, dan rawat inap. Waktu meninggal dikecualikan: jamnya disimpan apa adanya di data kepulangan, sedangkan jam selesai kunjungan paling awal sama dengan jam diterima |
| GF-42 | Pasien tanpa identitas tetap bertanda tak dikenal walaupun datanya sudah dilengkapi, dan NIK-nya tidak bisa diisi | NIK bisa diisi di **Ubah data pasien**. Tandanya lepas begitu nama, tanggal lahir, dan NIK terisi, lalu pasiennya bisa didaftarkan ke SATUSEHAT. Tanggal lahir yang masih perkiraan umur ditolak, kecuali NIK-nya memang menyebut 1 Januari. NIK yang sudah dipakai pasien lain ditolak dengan menyebut pemiliknya. Sesudah itu pasien mengikuti kelengkapan data yang sama dengan pasien lain |

### Branch `feat/antrean-booking-lanjutan` (2026-12-24)

#### Pasien yang tidak datang dan kunjungan yang tertinggal

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-27 | Booking yang tanggalnya lewat tetap terbuka selamanya. Task 99 tidak tercatat dan barisnya menumpuk | Server memeriksa tiap 15 menit. Antrean hari sebelumnya yang belum sampai ke poli menjadi **Tidak hadir** dengan task 99, dan kunjungannya dibatalkan dengan alasan tetap. Nomor loket yang tertinggal ikut ditutup. Booking yang SEP-nya sudah terbit atau yang sudah punya catatan klinis dibiarkan, dan tampil di Belum selesai |
| GF-28 | Pasien booking yang sudah check-in tidak bisa ditandai Tidak hadir di loket | Tidak hadir bisa dipilih untuk semua pasien yang belum sampai ke poli, juga yang sudah punya kunjungan. Kunjungannya ikut dibatalkan. Bila sudah ada catatan klinis, order, atau SEP terbit, server menolak dan menyebut sebabnya |
| GF-29 | Kunjungan lama yang lupa diselesaikan baru ketahuan saat pasiennya datang lagi dan check-in-nya ditolak | Tab **Belum selesai** di halaman Rawat Jalan memuat kunjungan hari sebelumnya, yang paling lama lebih dulu: yang sudah diperiksa untuk diselesaikan dokter, dan yang tidak pernah dilayani untuk dibatalkan atau diterima. Daftar yang sama ada di Beranda pendaftaran bagi loket, dan jumlahnya disorot di Beranda Antrean. Pasien hari sebelumnya bisa langsung diterima tanpa dipanggil di TV, dan jam mulainya memakai jam kunjungan itu. Saat diselesaikan, tanggal keluarnya sudah terisi hari kunjungan dan dokter menulis jamnya, supaya tanggal pulang di rekam medis dan klaim tidak menjadi hari ini. Kunjungan tidak pernah diselesaikan otomatis |
| Batal di Rawat Jalan | Kunjungan dibatalkan tanpa alasan dan tanpa pemeriksaan catatan klinis | Halaman Rawat Jalan dan Beranda pendaftaran memakai satu dialog: alasannya tercatat, kunjungan yang sudah dilayani ditolak, dan SEP yang harus dihapus di V-Claim disebutkan. Tab Batalkan Kunjungan memakai pemeriksaan server yang sama |

#### Melihat hari lain dan mengatur perangkat

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-30 | Antrean list hanya menampilkan hari ini | Pilihan tanggal di kepala Antrean list, tersimpan di alamat halaman. Hari lain hanya bisa dibaca: tidak ada tombol panggil, layani, maupun hadir. Kunjungannya diubah atau dibatalkan lewat **Buka kunjungan**. Petugas poli melihat jadwal berikutnya lewat periode **Rentang** di halaman Rawat Jalan |
| GF-22 | Cetak otomatis dan lebar kertas hanya bisa diatur dari Menu petugas di anjungan | Tab **Struk** di Pengaturan antrean, dan tombol pengaturan di tab Antrean halaman Farmasi karena akun Apoteker tidak bisa membuka Pengaturan. Pengaturannya tersimpan per komputer |
| GF-33 | TV yang semua pos atau polinya sudah dihapus tampil kosong tanpa keterangan | Pilihan yang sudah tidak ada diabaikan selama masih ada pilihan lain yang berlaku. Bila tidak ada yang tersisa, layar tetap kosong dan memberi tahu petugas untuk memilih lagi. TV itu sengaja tidak menampilkan semua poli, supaya nama pasien poli lain tidak muncul di sana |

#### Data pasien

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-24 | Pasien tanpa tanggal lahir bisa didaftarkan ke rawat jalan, lalu tidak ditemukan di anjungan | Pendaftaran rawat jalan ditahan sampai tanggal lahirnya diisi, di layar dan di server. Dialog menyebut isian yang kurang, dan **Lengkapi data** membuka formulir pada isian pertama yang kosong. Data pasien dianggap lengkap begitu semua isian wajibnya terisi. IGD tidak ditahan |

### Branch `feat/farmasi-telaah-cek-antrean` (2026-12-24)

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| Telaah tanpa nomor | Resep dari poli langsung bisa ditelaah walau pasiennya belum mengambil nomor, jadi obat disiapkan untuk pasien yang tidak bisa dipanggil | Menekan **Telaah** atau nama pasien membuka dialog **Pasien belum mengambil nomor farmasi** dengan pilihan **Berikan nomor** dan **Tunda dulu**. Nomor yang terbit tampil di dialog dan tercetak, lalu petugas lanjut ke telaah. Halaman resep yang dibuka lewat tautan langsung atau tab baru menampilkan dialog yang sama. Berlaku untuk resep rawat jalan hari ini yang belum ditelaah; resep IGD, rawat inap, dan kunjungan tanpa antrean dibuka seperti biasa |

### Branch `feat/antrean-farmasi-lanjutan` (2026-12-24)

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-20 | Kunjungan untuk tanggal lain tidak mendapat antrean. Pasiennya datang tanpa nomor poli dan kode booking, jadi tidak bisa memakai anjungan farmasi | Antrean dibuat berstatus Booked untuk tanggal itu, dan struknya langsung memuat nomor poli, tanggal, kode booking, dan QR. Pada hari pemeriksaan pasien check-in di anjungan, atau petugas menekan **Hadir** di Antrean list. Pasien Umum dan pasien BPJS yang SEP-nya sudah terbit langsung menunggu di poli; pasien BPJS tanpa SEP diarahkan ke loket admisi. Sebelum check-in, poli tidak bisa memanggil atau menerima pasien, dan kunjungannya tidak dihitung sebagai pasien yang sedang dilayani maupun tagihan |
| GF-21 | Jumlah pasien di depan pada struk menghitung semua pasien farmasi | Hanya menghitung pasien yang obatnya disiapkan di depo yang sama. Pasien dengan obat di dua depo menghitung antrean kedua depo itu |
| GF-23 | Layar TV farmasi menampilkan panggilan semua loket | Tiap TV memilih satu atau beberapa pos farmasi di Atur tampilan. Server hanya mengirim panggilan pos itu, jadi nama pasien pos lain tidak sampai ke TV-nya. Tanpa pilihan, semua pos tampil |
| Memanggil dari tab Antrean | Hanya pasien yang resepnya sudah ditelaah yang punya tombol panggil. Bila semua resep belum ditelaah, tab Antrean tidak bisa memanggil siapa pun | Semua pasien bernomor bisa dipanggil dari tab itu. Pasien yang resepnya belum ditelaah punya tombol **Panggil lebih awal** di kartunya, dan panel loket menawarkannya bila tidak ada lagi yang siap diserahkan. Bila pasiennya tidak datang, **Lewati** mengembalikannya ke tahap menunggu telaah. Memanggil tidak mencatat task BPJS |
| Memindai QR di anjungan | QR hanya bisa dibaca pemindai yang bekerja seperti papan ketik | Tombol **Pindai QR** membuka kamera mesin, juga di check-in anjungan pendaftaran. Gambar diolah di mesin itu dan tidak disimpan atau dikirim. Kamera berhenti begitu kode terbaca atau sesudah 45 detik. Kamera depan, belakang, atau mati dipilih di Menu petugas, dan tombolnya tidak tampil bila mesin tidak punya kamera |

### Branch `feat/antrean-farmasi-celah` (2026-12-24)

#### Pasien yang tidak bisa mengambil nomor

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-05 | Satu pasien hanya punya satu antrean aktif per hari, jadi poli kedua tidak mendapat nomor | Tiap kunjungan rawat jalan punya nomor poli, kode booking, dan nomor farmasi sendiri. Pasien yang masih menunggu di satu poli mendaftar ke poli kedua lewat loket, karena anjungan menolaknya supaya tidak dipanggil di dua tempat. Pasien yang tinggal menunggu obat melihat nomornya beserta tombol **Daftar ke poliklinik lain** |
| GF-06 | Kunjungan ke poliklinik yang belum diatur tidak mendapat nomor | Poliklinik itu didaftarkan sendiri saat kunjungan pertamanya, dengan kode tiga huruf dari namanya. Statusnya belum aktif di anjungan sampai diaktifkan di Pengaturan → Poli. Task pasien BPJS ditahan sampai kode poli BPJS-nya diisi, lalu dikirim |
| GF-08 | Pasien yang namanya berbeda ejaan tidak ditemukan | Tombol kedua di anjungan mencari dengan No. RM, NIK, atau nomor kartu BPJS beserta tanggal lahir |

#### Pemakaian anjungan

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-09 | Pasien mengetik 12 karakter | Struk pendaftaran memuat QR kode booking. Pemindai yang bekerja seperti papan ketik langsung mengisinya, dan mengirimnya bila pemindai diatur menambahkan Enter. Kodenya tetap tercetak sebagai teks |
| GF-10 | Struk hanya bisa dicetak dari layar hasil pendaftaran | **Struk Antrean** bisa dicetak ulang di tab Cetak Dokumen pada detail kunjungan |
| GF-11 | Nomor dari tombol **Beri nomor** dicetak dari tab Antrean | Tercetak langsung sesudah nomor terbit, kecuali cetak otomatis dimatikan |
| GF-12 | Hitungan percobaan hanya ada di memori aplikasi | Disimpan di database, jadi berlaku untuk semua proses dan bertahan saat aplikasi dijalankan ulang. Berlaku juga untuk anjungan pendaftaran |

#### Pelayanan di farmasi

| Kode | Keadaan sebelumnya | Cara kerja sekarang |
|---|---|---|
| GF-13 | Hanya terlihat sebagai penanda di kartu resep | Pasien yang resepnya masih berjalan tanpa nomor 30 menit sesudah pemeriksaan disorot di tab Antrean farmasi dan di Beranda Antrean |
| GF-14 | Pasien yang tidak datang tetap di daftar panggilan | Tombol **Lewati** di loket yang memanggil memindahkannya ke urutan paling belakang. Petugas masih bisa memanggilnya langsung bila pasiennya datang. Tidak ada task yang dikirim ke BPJS |
| GF-15 | Semua depo berbagi satu daftar panggil | Pos farmasi dipilihkan depo di Pengaturan → Pos dan loket. Loketnya hanya memanggil pasien yang obatnya disiapkan depo itu. Pos tanpa pilihan melayani semua depo. Pasien dengan obat di dua depo kembali ke daftar panggil depo kedua sesudah depo pertama selesai |
| GF-16 | Kepala rekam medis harus dimuat ulang | Halaman memeriksa nomornya tiap 30 detik selama pasien belum mengambil nomor, lalu berhenti |
| GF-17 | Resep rawat jalan tidak bisa dibatalkan dokter, dan resep yang dikembalikan menahan antrean | Dokter bisa membatalkan resep rawat jalan sampai farmasi menelaahnya, dan resep yang dikembalikan di semua unit. Antreannya selesai sendiri. Resep yang dikembalikan tidak lagi menahan antrean bila resep lain sudah diserahkan |

## Urutan yang disarankan

1. **GF-47** dan **GF-49**. Kecil dan tidak menunggu siapa pun.
2. **GF-26** dan **GF-25**, begitu admisi menetapkan batas hari dan apakah kuota boleh dilewati. **GF-39** dan **GF-51** bisa diputuskan bersamaan.
3. **GF-07** bersama **GF-40**, begitu farmasi menetapkan masa tebus resep.
4. **GF-48** bersama petugas rekam medis, karena menggabungkan dua rekam medis tidak bisa dikembalikan begitu saja.
5. **GF-18**, **GF-19**, **GF-31**, **GF-32**, dan **GF-36** bersama pengujian di sandbox BPJS.

## Belum diuji

- Tampilan branch `feat/batal-kunjungan-berbayar` di peramban: dialog batal yang ditahan, tab Batalkan Kunjungan, dan pesan gagal di Kasir. Aturannya beruji, dan jalur servernya sudah dicoba di database pengembangan.
- Tampilan branch `feat/antrean-celah-lanjutan` di peramban: dialog batal di IGD dan rawat inap, isian NIK pasien tak dikenal, dan pesan waktu keluar. Aturannya beruji, dan jalur servernya sudah dicoba di database pengembangan.
- Tampilan branch `feat/antrean-booking-lanjutan` di peramban: tab Belum selesai, dialog pembatalan, pilihan tanggal, tab Struk, dan pesan di TV. Aturannya beruji, dan penutupan, penerimaan pasien hari sebelumnya, serta daftar tertinggalnya sudah dicoba di database pengembangan.
- Penutupan otomatis dengan aplikasi yang berjalan di beberapa proses sekaligus. Tiap antrean dikunci database saat ditutup, tetapi belum dicoba dengan beban nyata.
- Dialog sebelum telaah di peramban, layar sentuh, dan dengan pencetak struk. Aturannya beruji, tampilannya belum dicoba.
- Kamera anjungan di mesin yang sebenarnya. Peramban hanya membuka kamera bila anjungan dibuka lewat `https` atau `localhost`, dan petugas menekan **Izinkan** sekali per mesin. Lewat alamat IP tanpa `https`, tombolnya tidak tampil dan pasien mengetik kode atau memakai pemindai.
- Anjungan farmasi di mesin layar sentuh, pencetakan 58 dan 80 mm, dan pemindaian QR dari struk tercetak.
- Dua anjungan mengambil nomor pada saat bersamaan untuk pasien yang sama. Barisnya dikunci database dan angkanya unik per tanggal, tetapi belum dicoba dengan beban nyata.
