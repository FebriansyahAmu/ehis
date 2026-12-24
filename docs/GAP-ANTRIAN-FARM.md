# Celah antrean farmasi rawat jalan

Daftar celah di alur antrean farmasi: yang sudah ditutup beserta cara kerjanya sekarang, dan yang masih terbuka beserta usulannya. Untuk pengembang EHIS dan penanggung jawab alur farmasi rawat jalan.
Cara kerja lengkapnya ada di [BACKEND-ANTREAN.md](BACKEND-ANTREAN.md#antrean-farmasi).

Status 2026-12-24, branch `feat/farmasi-telaah-cek-antrean`: **15 dari 20 celah pertama selesai**. Branch ini menahan telaah resep rawat jalan yang pasiennya belum mengambil nomor farmasi (GF-34 di [Perlu keputusan](#perlu-keputusan)). Lima sisanya disimpan sampai ada keputusan (GF-07, GF-18, GF-19, GF-22, GF-24). Sembilan celah baru ditemukan saat mengerjakannya (GF-25 sampai GF-33).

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
- [x] GF-23 Layar TV farmasi belum bisa disaring per depo

Belum, menunggu keputusan atau pihak luar:

- [ ] GF-07 Resep ditebus keesokan harinya
- [ ] GF-18 Nomor farmasi belum dikirim ke BPJS
- [ ] GF-19 Nomor farmasi belum bisa diambil dari Mobile JKN
- [ ] GF-22 Cetak otomatis di komputer farmasi hanya bisa diatur dari anjungan
- [ ] GF-24 Data pasien tanpa tanggal lahir tidak bisa dicari di anjungan

Belum, temuan baru:

- [ ] GF-25 Batas mendaftarkan kunjungan untuk hari lain
- [ ] GF-26 Kuota dan hari praktik dokter tidak terlihat saat memilih tanggal
- [ ] GF-27 Booking yang pasiennya tidak datang tidak pernah ditutup
- [ ] GF-28 Pasien booking yang tidak datang ke loket tidak bisa ditandai Tidak hadir
- [ ] GF-29 Check-in ditolak selama kunjungan lain belum diselesaikan
- [ ] GF-30 Belum ada daftar booking untuk hari berikutnya
- [ ] GF-31 Booking dari loket baru dikirim ke BPJS saat pasien check-in
- [ ] GF-32 QR dari Mobile JKN belum pernah dicoba
- [ ] GF-33 TV yang pos atau polinya sudah dihapus tampil kosong

## Alur yang berlaku

1. Pasien didaftarkan di loket atau anjungan dan menerima struk berisi nomor poli, **kode booking**, dan QR-nya. Kunjungan rawat jalan bisa didaftarkan untuk hari lain; struknya sudah bernomor poli untuk hari itu.
2. Pasien yang didaftarkan untuk hari lain **check-in** pada hari pemeriksaan, di anjungan pendaftaran atau lewat tombol **Hadir** di Antrean list. Sebelum itu poli belum bisa memanggilnya.
3. Dokter memeriksa dan mengirim resep.
4. Di **anjungan farmasi** (`/ehis-antrian/apm/farmasi`) pasien memindai QR dengan kamera anjungan atau pemindai, atau mengetik kode booking. Tanpa struk, pasien memakai nama, atau No. RM, NIK, atau nomor kartu BPJS. Keduanya disertai tanggal lahir.
5. Bila kunjungannya hari ini dan resepnya sudah dikirim, nomor `FA-001` terbit dan tercetak.
6. Petugas menelaah resep, lalu memanggil pasien ke loket yang melayani depo obatnya. Bila pasiennya belum mengambil nomor, telaah ditahan: petugas memberi nomor saat itu juga, atau menundanya. Panggilan dilakukan dari tab Antrean di halaman Farmasi.
7. Pasien yang dipanggil tetapi tidak datang dilewati, dan dipanggil lagi sesudah pasien lain.
8. Resep terakhir diserahkan, antreannya selesai sendiri.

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

### Disimpan sampai ada keputusan

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-07 | S | Resep baru ditebus keesokan harinya | Kode booking ditolak karena bukan untuk hari ini. Obat diserahkan langsung dari Worklist resep | **Menunggu keputusan** berapa hari resep boleh ditebus. Sesudah itu nomor diterbitkan pada tanggal penebusan |
| GF-18 | S | `antrean/farmasi/add` (`nomorantrean`, `jenisresep`) belum dikirim ke BPJS | Peserta tidak melihat nomor farmasinya di Mobile JKN. Task 6 dan 7 tetap dikirim | **Menunggu sandbox Antrean RS.** Dikirim saat nomor `FA` terbit. Jenis resep racikan atau non-racikan diturunkan dari isi resep |
| GF-19 | S | `POST /antrean-farmasi` yang dipanggil Mobile JKN belum ada | Nomor farmasi belum bisa diambil dari ponsel | **Menunggu web service Mobile JKN** (`x-token`), yang belum ada untuk semua antrean. Isinya pembungkus tipis di atas [nomorFarmasiService](../src/lib/services/antrean/nomorFarmasiService.ts) |
| GF-22 | R | Petugas farmasi yang menekan **Beri nomor** memakai pengaturan cetak otomatis dan lebar kertas dari peramban yang sama | Pengaturannya hanya bisa diubah dari Menu petugas di anjungan, dibuka di komputer itu | Pengaturan struk dipindah ke Pengaturan antrean |
| GF-24 | R | Semua pencarian di anjungan memerlukan tanggal lahir | Pasien yang datanya tanpa tanggal lahir memakai kode booking, atau petugas menekan **Beri nomor** | Lengkapi tanggal lahir saat pendaftaran. Tidak perlu perubahan di anjungan |

### Temuan baru dan hubungannya

**Muncul karena kunjungan kini bisa didaftarkan untuk hari lain (GF-20).** Sebelumnya antrean hanya ada pada hari yang sama, jadi keadaan ini belum pernah terjadi.

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-26 | S | Pendaftaran ke dokter yang tidak praktik pada tanggal itu ditolak dengan menyebut hari praktiknya, tetapi hari praktik dan sisa kuota tidak tampil saat memilih tanggal. Kuota juga tidak diperiksa di loket | Petugas bisa mendaftarkan melebihi kuota tanpa peringatan. Lihat jadwal di Pengaturan antrean → Jadwal | **Menunggu keputusan** apakah loket boleh melebihi kuota. Hari praktik dan sisa kuota ditampilkan di pilihan tanggal, dengan peringatan atau penolakan sesuai keputusan itu |
| GF-27 | S | Booking yang tanggalnya lewat tetap berstatus Booked, dan kunjungannya tetap Registered | Dasbor pasien menandainya **Tidak datang** dan pasien bisa didaftarkan lagi, tetapi task 99 tidak tercatat dan barisnya menumpuk. Petugas membatalkan lewat tab Batalkan Kunjungan | Penutupan otomatis tiap malam: antrean menjadi Tidak hadir, kunjungan dibatalkan dengan alasan tetap, task 99 dicatat. Bisa sekaligus menutup antrean lain yang tertinggal |
| GF-28 | S | Pasien booking yang sudah check-in dan diarahkan ke loket admisi, lalu tidak datang saat dipanggil, tidak bisa ditandai **Tidak hadir** karena sudah punya kunjungan | Petugas membatalkan lewat kunjungannya. Pesan penolakannya sudah menyebut itu | Tombol Tidak hadir ikut membatalkan kunjungan yang belum punya catatan klinis |
| GF-29 | S | Check-in ditolak bila pasien punya kunjungan lain yang belum diselesaikan, misalnya kunjungan minggu lalu yang lupa ditutup dokter | Pasien diarahkan ke loket admisi, dan petugas menyelesaikan kunjungan lama lebih dulu | Daftar kunjungan rawat jalan kemarin yang belum selesai, supaya ditutup sebelum pasiennya datang lagi |
| GF-30 | R | Antrean list, Beranda, dan worklist poli hanya menampilkan hari ini | Petugas tidak bisa melihat siapa yang dijadwalkan besok, kecuali membuka pasiennya satu per satu | Pilihan tanggal di Antrean list, hanya baca untuk hari lain |

**Berhubungan dengan BPJS.** Baru bisa dipastikan bersama GF-18 dan GF-19, saat akses sandbox Antrean RS ada.

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-31 | S | Pengiriman ke BPJS dimulai dari task, sedangkan booking belum punya task | Booking yang dibuat di loket belum terlihat di Mobile JKN sampai pasiennya check-in | `antrean/add` dikirim begitu booking dibuat, dan `antrean/batal` bila dibatalkan |
| GF-32 | R | Isi QR yang ditampilkan Mobile JKN belum diketahui | Anjungan menerima QR yang isinya kode booking saja. QR lain ditolak dengan pesan, dan pasien mengetik kodenya | Uji dengan booking Mobile JKN yang sebenarnya. Bila isinya berbeda, cukup [kodeDariQr](../src/lib/antrean/apm/isian.ts) yang disesuaikan |

**Berhubungan dengan pos dan depo (GF-15, GF-21, GF-23).** Hanya terasa di rumah sakit dengan beberapa depo rawat jalan.

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-33 | R | TV menyimpan pos atau poli pilihannya. Bila semuanya sudah dihapus di Pengaturan, tidak ada panggilan yang tampil | Layar kosong sampai petugas menekan **Tampilkan semua** di Atur tampilan | Pilihan yang sudah tidak ada diabaikan, dan layar memberi tahu petugas |

## Celah yang sudah ditutup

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

1. **GF-27**, bersama GF-28. Tidak menunggu pihak luar, dan makin lama ditunda makin banyak booking lama yang menumpuk.
2. **GF-26** dan **GF-25**, begitu admisi menetapkan batas hari dan apakah kuota boleh dilewati.
3. **GF-07**, begitu farmasi menetapkan masa tebus resep.
4. **GF-18**, **GF-19**, **GF-31**, dan **GF-32** bersama pengujian Antrean RS di sandbox BPJS.
5. Sisanya kecil dan bisa disisipkan: GF-30, GF-29, GF-22, GF-33, GF-24.

## Belum diuji

- Dialog sebelum telaah di peramban, layar sentuh, dan dengan pencetak struk. Aturannya beruji, tampilannya belum dicoba.
- Kamera anjungan di mesin yang sebenarnya. Peramban hanya membuka kamera bila anjungan dibuka lewat `https` atau `localhost`, dan petugas menekan **Izinkan** sekali per mesin. Lewat alamat IP tanpa `https`, tombolnya tidak tampil dan pasien mengetik kode atau memakai pemindai.
- Anjungan farmasi di mesin layar sentuh, pencetakan 58 dan 80 mm, dan pemindaian QR dari struk tercetak.
- Dua anjungan mengambil nomor pada saat bersamaan untuk pasien yang sama. Barisnya dikunci database dan angkanya unik per tanggal, tetapi belum dicoba dengan beban nyata.
