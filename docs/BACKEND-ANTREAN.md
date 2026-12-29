# Backend Antrean: skema, kontrak, dan alur

Kontrak backend modul `/ehis-antrian`: tabel, aturan status, endpoint, dan pengiriman task ke BPJS Antrean RS.
Pendamping: [FLOW-RJ-ONSITE.md](FLOW-RJ-ONSITE.md) (alur pelayanan) · [API-ANTREAN.md](API-ANTREAN.md) (web service BPJS dua arah) · [BACKEND-FLOWS.md](BACKEND-FLOWS.md) (layering, galat, DoD).

Status 2026-12-24: skema, service, API, klien API, dan pengirim task selesai. **Semua halaman modul antrean dan tab Antrean di modul Farmasi memakai API ini**, kecuali data contoh di Referensi. Yang belum ada tercatat di §8, dan khusus farmasi di [GAP-ANTRIAN-FARM.md](GAP-ANTRIAN-FARM.md).

## 1. Tabel

Schema Postgres `antrean` (migrasi `20261223120000_antrean`, `20261223140000_antrean_task_antre_at`, `20261223150000_antrean_nomor_poli`, `20261223170000_antrean_farmasi`, `20261224120000_antrean_farmasi_anjungan`, `20261224140000_antrean_celah_farmasi`), jadwal dokter di schema `master`.

| Tabel | Isi | Aturan yang dijaga database |
|---|---|---|
| `antrean.poli` | Poliklinik yang memakai antrean: ruangan, kode 3 huruf untuk nomor, kode poli BPJS, aktif di anjungan atau tidak | satu baris per ruangan, kode unik |
| `antrean.pos`, `pos_poli` | Pos pelayanan, layanannya (`Admisi` atau `Farmasi`), kelompok pasien baru yang diterima, poli yang dilayani | nama unik selama belum dihapus, layanan hanya dua pilihan itu |
| `antrean.pos_depo` | Depo yang dilayani pos farmasi. Kosong berarti semua depo | satu baris per pos dan depo |
| `antrean.loket` | Loket dan huruf nomornya (`A` → `A-01`). Loket farmasi tidak berhuruf | huruf unik di semua pos selama belum dihapus |
| `antrean.sesi_loket` | Siapa membuka loket mana, sejak kapan | satu sesi terbuka per loket dan per petugas |
| `antrean.antrean` | Satu kedatangan beserta statusnya, nomor loket (`awalan`, `angka`), nomor poli (`poli_awalan`, `poli_angka`), dan nomor farmasi (`farmasi_angka`) | ketiga nomor unik per tanggal, nomor poli terisi lengkap beserta polinya atau kosong semua, satu antrean di loket pendaftaran per pasien per hari, satu booking per pasien per poli per hari, pasien lama wajib punya data pasien |
| `antrean.penghitung` | Angka terakhir per tanggal dan awalan | dinaikkan atomik, mulai dari 01 tiap hari |
| `antrean.task` | Task 1–7 dan 99, sekaligus antrean kirim ke BPJS | satu baris per task per antrean |
| `antrean.percobaan` | Hitungan percobaan di anjungan. Nama dan nomor pasien hanya disimpan sebagai hash | satu baris per kunci, dinaikkan atomik |
| `antrean.riwayat` | Siapa melakukan apa dan kapan | hanya bisa ditambah (trigger menolak ubah dan hapus) |
| `master.jadwal_dokter`, `jadwal_slot` | Jadwal praktik, kuota JKN dan non-JKN, menit per pasien | satu jadwal per dokter per poli |

`encounter.kunjungan.antrean_kodebooking` menjadi foreign key ke `antrean.antrean.kodebooking`.

## 2. Status dan task

Satu berkas menentukan semua perpindahan status: [alur.ts](../src/lib/antrean/aturan/alur.ts). Aksi yang tidak cocok dengan status sekarang ditolak.

| Aksi | Dari | Menjadi | Task | Pemicu |
|---|---|---|:---:|---|
| `hadirAdmisi` | Booked | MenungguAdmisi | 1 | anjungan mencetak nomor loket, atau pasien booking check-in dan masih perlu ke loket |
| `panggilAdmisi` | MenungguAdmisi, DipanggilAdmisi | DipanggilAdmisi | | panggil berikutnya atau panggil ulang |
| `layaniAdmisi` | DipanggilAdmisi | DilayaniAdmisi | 2 | petugas membuka data pasien |
| `daftarPoli` | sebelum poli | MenungguPoli | 3 | kunjungan rawat jalan didaftarkan untuk hari ini, nomor poli terbit. Untuk hari lain, saat pasiennya check-in |
| `panggilPoli` | MenungguPoli, DipanggilPoli | DipanggilPoli | 4 | kunjungan `call` / `recall` |
| `layaniPoli` | MenungguPoli, DipanggilPoli | DilayaniPoli | 4 | kunjungan `receive` |
| `selesaiPoli` | DilayaniPoli | Selesai | 5 | kunjungan `complete`, tidak ada resep berjalan |
| `keFarmasi` | DilayaniPoli | MenungguFarmasi | 5 | kunjungan `complete` dengan resep berjalan, atau pasien mengambil nomor farmasi lebih dulu |
| `bukaLagi` | tahap farmasi, Selesai | DilayaniPoli | | kunjungan `reopen` (batal selesai) di hari yang sama, atau resep tambahan untuk pasien bernomor farmasi yang antreannya sudah selesai |
| `panggilFarmasi` | tahap farmasi | DipanggilFarmasi | | loket farmasi memanggil berikutnya, memanggil pasien tertentu, atau panggil ulang |
| `lewatiFarmasi` | DipanggilFarmasi | DilayaniFarmasi | | petugas melewati pasien yang tidak datang |
| `lewatiTelaah` | DipanggilFarmasi | MenungguFarmasi | | sama, untuk pasien yang dipanggil sebelum resepnya ditelaah |
| `layaniFarmasi` | MenungguFarmasi, DipanggilFarmasi | DilayaniFarmasi | 6 | telaah resep, atau obat yang tersisa disiapkan depo lain |
| `tungguTelaah` | DilayaniFarmasi, DipanggilFarmasi | MenungguFarmasi | | resep yang tersisa belum ditelaah |
| `selesaiFarmasi` | tahap farmasi | Selesai | 7 | semua resep diserahkan |
| `tutupFarmasi` | tahap farmasi | Selesai | | semua resep dibatalkan |
| `tidakHadir` | sebelum poli | TidakHadir | 99 | petugas loket, atau penutupan otomatis sesudah harinya lewat |
| `batal` | sebelum Selesai | Batal | 99 | petugas, atau kunjungan dibatalkan |

- Pasien lama tidak mencatat task 1 dan 2.
- Waktu task selalu sesudah task sebelumnya, dan tiap task dicatat sekali. Panggil ulang hanya menaikkan `panggilan_ke`.
- Task untuk antrean hari sebelumnya dicatat pada menit terakhir hari itu (`waktuLayanan` di [tanggal.ts](../src/lib/antrean/aturan/tanggal.ts)), supaya tanggalnya tetap tanggal antreannya.
- Task yang terlewat ikut dicatat supaya urutannya utuh. Contoh: pasien baru didaftarkan tanpa menekan Layani, maka task 2 dan 3 dicatat bersamaan.
- Poli dan farmasi tidak punya tombol sendiri di API antrean. Statusnya mengikuti kunjungan dan resep dalam transaksi yang sama ([antreanKunjunganService](../src/lib/services/antrean/antreanKunjunganService.ts)). Baris antrean dikunci lebih dulu, sehingga panggilan yang datang bersamaan tidak membatalkan telaah atau penyerahan obat.
- `DilayaniFarmasi` berarti paling sedikit satu resepnya sudah ditelaah dan belum diserahkan.
- Batal selesai tidak membuka antrean hari sebelumnya.
- Antrean yang sudah terhubung ke kunjungan dibatalkan lewat kunjungannya. **Tidak hadir** sebaliknya: ditandai di antreannya, dan kunjungannya ikut dibatalkan dalam transaksi yang sama.
- Penjamin kunjungan yang diubah ikut mengubah cara bayar dan nomor rujukan antreannya. Bila antrean sudah diterima BPJS, data di sisi BPJS tidak ikut berubah.

### Nomor loket, nomor poli, dan nomor farmasi

Satu antrean membawa sampai tiga nomor, satu per tahap:

| Tahap | Contoh | Terbit saat |
|---|---|---|
| Loket pendaftaran | `A-01` | diambil di anjungan |
| Poliklinik | `INT-01`, `BED-02` | kunjungannya didaftarkan |
| Farmasi | `FA-001` | diambil di anjungan farmasi, atau diberikan petugas farmasi |

Nomor terbaru dipakai di papan, layar, suara, dan struk. BPJS tetap menerima nomor poli.

- Urutan nomor poli dihitung per kode poli per hari dari `antrean.penghitung`, sama dengan nomor yang diberikan anjungan. Pasien yang dari anjungan sudah membawa `INT-03` tetap memakai nomor itu, kecuali polinya diganti di loket.
- Kode tiga huruf diatur di Pengaturan → Poli.
- Pendaftaran **tanpa** nomor antrean tetap mendapat nomor poli, untuk hari ini maupun hari lain. Antreannya bersumber `Loket`, sedangkan nomor dari anjungan bersumber `Onsite`. Pasien yang belum pernah berkunjung dicatat sebagai pasien baru, sehingga task 1 dan 2 ikut tercatat dengan jam pendaftarannya.
- Poliklinik yang belum ada di Pengaturan → Poli didaftarkan sendiri saat kunjungan pertamanya ([poliAntrean](../src/lib/services/antrean/poliAntrean.ts)). Kodenya diambil dari nama ruangan ([kodePoli](../src/lib/antrean/aturan/kodePoli.ts)), dan polinya belum aktif, jadi belum bisa dipilih di anjungan.
- Satu pasien bisa punya beberapa antrean dalam sehari, satu per kunjungan. Baris pasiennya dikunci saat nomor diterbitkan, jadi dua pendaftaran bersamaan tidak menghasilkan nomor kembar.
- Pasien yang masih memegang nomor loket memakai antrean itu. Bila nomornya untuk poli lain (misalnya booking Mobile JKN), pendaftaran ditolak dengan menyebut nomor dan polinya, supaya booking tidak berpindah poli tanpa disadari.
- DPJP wajib bila polinya aktif dan antreannya dilaporkan ke BPJS, yaitu polinya punya kode BPJS atau pasiennya BPJS. Dokter tidak bisa diisi sesudah pendaftaran, jadi task tanpa dokter akan tertahan selamanya. Dialog pendaftaran sudah memintanya di langkah pertama bila ada dokter yang ditugaskan ke poli itu.
- Pilihan nomor yang ditampilkan ada di satu berkas: [nomorAntrean.ts](../src/lib/antrean/nomorAntrean.ts). `nomorBerlaku` untuk baris database, `nomorTampil` untuk DTO, `nomorDiPoli` untuk layar rawat jalan dan kiriman BPJS yang tidak mengikuti nomor farmasi.
- Petugas loket mencetak nomor poli dari layar hasil pendaftaran, memakai struk yang sama dengan anjungan ([StrukAntrean](../src/components/cetakan/strukAntrean/StrukAntrean.tsx)). Struk itu memuat QR kode booking dan bisa dicetak ulang dari tab Cetak Dokumen pada detail kunjungan.

### Kunjungan untuk hari lain

Kunjungan rawat jalan bisa didaftarkan paling jauh 90 hari ke depan ([mendatang.ts](../src/lib/kunjungan/mendatang.ts)). IGD dan rawat inap hanya untuk hari ini.

- Antreannya dibuat berstatus **Booked** pada tanggal itu dengan nomor poli, dokter, dan jadwalnya, tanpa task. Struknya memuat tanggal dan arahan check-in.
- Dokter yang punya jadwal di poli itu tetapi tidak praktik pada hari yang dipilih ditolak, dengan menyebut hari praktiknya. Dokter tanpa jadwal sama sekali diterima. Kuota tidak diperiksa.
- **Check-in** satu layanan untuk anjungan dan petugas ([checkinService](../src/lib/services/antrean/checkinService.ts)), hanya pada hari pemeriksaan. Jam kunjungan diganti jam check-in, supaya lama menunggu dihitung sejak pasien datang.
- Pasien Umum, dan pasien BPJS yang SEP-nya sudah terbit, langsung menunggu di poli. Pasien BPJS tanpa SEP mendapat nomor loket, dan antreannya pindah ke poli begitu penjaminnya disimpan di loket.
- Check-in ditolak bila pasien masih punya kunjungan lain yang belum selesai.
- Sebelum check-in, kunjungannya tidak bisa dipanggil, diterima, atau diselesaikan, tetapi bisa dibatalkan. Kunjungan itu juga tidak dihitung sebagai pasien yang dilayani, tagihan, maupun kunjungan terakhir. Saringannya satu berkas: [saringBooking.ts](../src/lib/dal/kunjungan/saringBooking.ts).
- Pasien yang sedang dilayani tetap bisa didaftarkan untuk besok atau sesudahnya. Dua kunjungan rawat jalan di hari yang sama ditolak seperti sebelumnya ([jadwalKunjungan.ts](../src/lib/services/kunjungan/jadwalKunjungan.ts)). Booking hari ini tidak menghalangi pendaftaran IGD dan rawat inap.

### Pasien yang tidak datang dan kunjungan yang tertinggal

Antrean yang belum sampai ke poli ditutup server. Kunjungan yang sudah sampai ke poli diselesaikan petugas, karena hanya dokter yang tahu apakah pasiennya sudah diperiksa.

- **Menandai Tidak hadir** ([tidakHadirService](../src/lib/services/antrean/tidakHadirService.ts)) satu layanan untuk petugas loket dan penutupan otomatis. Kunjungannya ikut dibatalkan dengan alasan menurut tahapnya ([tidakHadir.ts](../src/lib/antrean/aturan/tidakHadir.ts)). Bila kunjungannya sudah punya catatan klinis, order, atau SEP terbit, semuanya ditolak dan tidak ada yang berubah.
- **Penutupan otomatis** ([penutupanService](../src/lib/services/antrean/penutupanService.ts)) berjalan di server setiap `ANTREAN_TUTUP_INTERVAL_MS` (bawaan 900000 atau 15 menit, paling cepat 60000, `0` = mati). Yang ditutup: antrean bertanggal sebelum hari ini yang belum sampai ke poli, termasuk nomor loket yang tertinggal. Booking yang SEP-nya sudah terbit dilewati.
- Tiap antrean ditutup dalam transaksinya sendiri dengan pelaku "Sistem". Satu yang ditolak tidak menahan yang lain, dan dicoba lagi pada putaran berikutnya.
- **Belum selesai.** `GET /kunjungan?unit=RawatJalan&hari=sebelumnya` memuat kunjungan hari sebelumnya yang belum selesai, yang paling lama lebih dulu. Halaman Rawat Jalan, Beranda pendaftaran, dan Beranda Antrean memakai data yang sama ([useBelumSelesai](../src/components/shared/kunjungan/useBelumSelesai.ts)), dimuat tiap 5 menit dan paling banyak 500. `hari=ini` memuat kunjungan hari ini dan kunjungan lama yang baru diselesaikan hari ini, jadi yang tertinggal tidak bercampur dengan antrean berjalan. Dialog Selesaikan mengisi tanggal keluar dengan hari kunjungan itu dan mengosongkan jamnya, karena tanggal pulang di klaim diambil dari sana.
- Pasien hari sebelumnya bisa langsung diterima tanpa dipanggil, supaya nomornya tidak muncul di TV hari ini. Jam mulai pelayanannya memakai jam kunjungan itu ([penerimaan.ts](../src/lib/kunjungan/penerimaan.ts)). Kunjungan tidak pernah diselesaikan otomatis.
- **Membatalkan kunjungan** satu layanan ([pembatalanService](../src/lib/services/kunjungan/pembatalanService.ts)): melepas tempat tidur dan SPRI, mencatat alasan, dan menolak kunjungan yang sudah punya catatan rekam medis atau yang uangnya masih dipegang rumah sakit ([halanganBatal](../src/lib/kunjungan/halanganBatal.ts)). Rawat jalan, IGD, rawat inap, dan loket memakainya lewat `POST /kunjungan/:id/batalkan`. Tabel yang diperiksa terdaftar di [tabelCatatan.ts](../src/lib/dal/kunjungan/tabelCatatan.ts), dan ujinya gagal bila ada tabel rekam medis baru yang belum didaftarkan.
- **Waktu keluar** yang diisi dokter menjadi jam task 5, selama letaknya sesudah task 4. Dialog dan server menolak waktu keluar sebelum pasien diterima ([waktuSelesai.ts](../src/lib/kunjungan/waktuSelesai.ts)). Waktu meninggal dikecualikan: jamnya disimpan apa adanya di disposisi, dan `selesai_at` paling awal sama dengan jam diterima.

### Antrean farmasi

Antrean farmasi hanya berisi kunjungan **rawat jalan** yang punya antrean. Resep IGD, rawat inap, dan resep pulang tidak masuk.

**Mengambil nomor.** Pasien memakai kode booking dari struk pendaftarannya di anjungan farmasi. Tanpa struk, pasien memakai nama, atau No. RM, NIK, atau nomor kartu BPJS, disertai tanggal lahir. Satu layanan menerbitkan nomor untuk anjungan dan petugas ([nomorFarmasiService](../src/lib/services/antrean/nomorFarmasiService.ts)), dan syaratnya satu fungsi murni ([halanganNomorFarmasi](../src/lib/antrean/aturan/farmasi.ts)):

| Keadaan | Hasil |
|---|---|
| Kunjungan hari ini, sudah diperiksa, ada resep berjalan | nomor terbit |
| Sudah punya nomor | nomor yang sama, tanpa struk otomatis kedua |
| Tanggal lain · dibatalkan · belum diperiksa · belum ada resep · obat sudah diserahkan · antrean sudah selesai | ditolak dengan sebab dan arahan masing-masing |

- Nomornya satu urutan per hari, `FA-001` dan seterusnya, untuk semua loket farmasi. Barisnya dikunci lebih dulu, jadi kode booking yang dimasukkan dua kali tidak menghasilkan dua nomor.
- Kunjungan tidak harus sudah diselesaikan. Bila masih berjalan, pasien masuk tahap farmasi saat itu juga dan task 5 dicatat. Kunjungan yang diselesaikan kemudian tidak mengubah antreannya lagi.
- Kunjungan yang selesai **tidak** menerbitkan nomor. Layar rawat jalan menampilkan kode booking dan mengarahkan pasien ke anjungan farmasi.
- Antrean terhubung ke kunjungan, dan kunjungan ke semua resepnya. Resep yang dibuat, ditelaah, diserahkan, atau dibatalkan memperbarui antrean di transaksi yang sama, jadi antrean selesai sendiri begitu resep terakhirnya diserahkan.
- Resep yang dikembalikan ke dokter tetap menahan antrean, kecuali resep lain pasien itu sudah diserahkan. Dokter bisa membatalkannya, dan antreannya selesai sendiri ([pembatalan](../src/lib/resep/pembatalan.ts)).
- **Pasien bernomor farmasi tetap di antrean farmasi selama resepnya berjalan.** Membatalkan selesai kunjungan tidak mengeluarkannya, dan resep tambahan di hari yang sama mengembalikannya dengan nomor yang sama. Task BPJS yang sudah tercatat tidak diulang.

**Memanggil.** Loket farmasi ada di pos berlayanan `Farmasi`, dibuka dan ditutup petugas, dan punya riwayat, tanpa huruf nomor. Aturannya satu kode untuk kedua layanan ([sesiLoketService](../src/lib/services/antrean/sesiLoketService.ts), [layanan.ts](../src/lib/antrean/aturan/layanan.ts)).

- **Panggil berikutnya** mengambil pasien bernomor yang resepnya sudah ditelaah (`DilayaniFarmasi`): prioritas dulu, lalu nomor terkecil. Pasien yang resepnya belum ditelaah tidak ikut dipanggil otomatis, supaya tidak menunggu di loket sebelum obatnya disiapkan.
- **Panggil lebih awal** memanggil satu pasien yang resepnya belum ditelaah, dari kartunya atau dari panel loket bila tidak ada lagi yang siap diserahkan. Resepnya tetap ditelaah seperti biasa, dan pasien tetap di loket itu selama telaahnya.
- **Lewati** memindahkan pasien yang tidak datang ke urutan paling belakang (`farmasi_lewat_at`). Pasien yang dipanggil sebelum resepnya ditelaah kembali ke tahap menunggu telaah. Hanya loket yang memanggilnya yang bisa melewatinya, tidak ada task yang dicatat, dan tandanya hilang saat pasien dipanggil lagi.
- **Depo.** Pos farmasi bisa dibatasi ke depo tertentu. Loketnya hanya memanggil pasien yang obatnya disiapkan depo itu, dan menolak pasien depo lain dengan menyebut deponya. Pos tanpa pilihan depo melayani semuanya. Jumlah pasien di depan pada struk memakai pembagian yang sama.
- Pasien yang belum mengambil nomor tidak masuk daftar panggil, layar, maupun hitungan menunggu.
- Pasien dengan beberapa resep tetap di loket sampai semua obat yang disiapkan depo loket itu diserahkan. Bila sisanya ada di depo lain, pasien kembali ke daftar panggil untuk loket depo itu.
- Memanggil tidak mencatat task. Task 6 dan 7 tetap mengikuti telaah dan penyerahan obat.
- Satu petugas hanya bisa membuka satu loket pada satu waktu, termasuk antara loket pendaftaran dan loket farmasi.

## 3. Endpoint

Semua di `/api/v1`, memakai `route()` (sesi, asal permintaan, izin, validasi Zod, amplop jawaban). Skema dan DTO ada di [src/lib/schemas/antrean/](../src/lib/schemas/antrean/), klien peramban di [src/lib/api/antrean/](../src/lib/api/antrean/).

| Endpoint | Metode | Izin |
|---|---|---|
| `/antrean` (saring tanggal, status, jenis, cara bayar, poli, loket, `kunjunganId`, `diubahSejak`; cursor) | GET | `antrean.antrean:read` |
| `/antrean/:id` (dengan riwayat) | GET | `antrean.antrean:read` |
| `/antrean/:id/status` (`hadir` = check-in booking hari ini, `panggil`, `layani`, `tidakHadir`, hanya tahap loket pendaftaran) | PATCH | `antrean.antrean:update` dan `antrean.loket:create`; `tidakHadir` untuk pasien yang sudah punya kunjungan juga butuh `registration.kunjungan:update` |
| `/antrean/:id/pasien` (`noRm`, mencatat pasien di antreannya) | PUT | `antrean.antrean:update` dan `antrean.loket:create` |
| `/antrean/:id/batal` (alasan wajib) | POST | `antrean.antrean:delete` |
| `/antrean/sesi` | GET, POST | `antrean.loket:read`, `:create` |
| `/antrean/sesi/:id/tutup` | POST | `antrean.loket:update` |
| `/antrean/sesi/:id/panggil-berikutnya` | POST | `antrean.antrean:update` |
| `/antrean/sesi/:id/riwayat` (kegiatan loket selama sesi itu) | GET | `antrean.loket:read` |
| `/antrean/farmasi/pos` (pos dan loket farmasi untuk memilih loket) | GET | `antrean.farmasi:read` |
| `/antrean/farmasi/sesi` | GET, POST | `antrean.farmasi:read`, `:create` |
| `/antrean/farmasi/sesi/:id/riwayat` | GET | `antrean.farmasi:read` |
| `/antrean/farmasi/sesi/:id/tutup`, `/panggil-berikutnya` | POST | `antrean.farmasi:update` |
| `/antrean/farmasi/panggil/:id` (memanggil pasien tertentu ke loket yang sedang dibuka petugas) | POST | `antrean.farmasi:update` |
| `/antrean/farmasi/lewati/:id` (memindahkan pasien yang tidak datang ke urutan paling belakang) | POST | `antrean.farmasi:update` |
| `/antrean/farmasi/nomor` (petugas memberi nomor, `kodebooking`) | POST | `antrean.farmasi:update` |
| `/antrean/farmasi/anjungan/cari` (`jenis` = `nama`, `noRm`, `nik`, atau `kartu`, disertai `tanggalLahir` → kunjungan poli hari ini yang bisa mengambil nomor) | POST | `antrean.anjunganfarmasi:read` |
| `/antrean/farmasi/anjungan/nomor` (`kodebooking` → nomor farmasi) | POST | `antrean.anjunganfarmasi:create` |
| `/antrean/pos`, `/antrean/pos/:id`, `/antrean/pos/:id/loket` | GET, POST, PATCH, DELETE | `antrean.pengaturan:*` |
| `/antrean/loket/:id` | PATCH, DELETE | `antrean.pengaturan:*` |
| `/antrean/poli`, `/antrean/poli/:id` | GET, POST, PATCH | `antrean.pengaturan:*` |
| `/antrean/poli/calon` (poliklinik yang belum memakai antrean) | GET | `antrean.pengaturan:create` |
| `/antrean/depo` (depo farmasi yang bisa dipilih untuk pos farmasi) | GET | `antrean.pengaturan:read` |
| `/antrean/jadwal` (jadwal dokter untuk halaman antrean) | GET | `antrean.view:read` |
| `/antrean/anjungan/kesiapan`, `/jadwal` | GET | `antrean.anjungan:read` |
| `/antrean/anjungan/pasien`, `/booking` | POST | `antrean.anjungan:read` |
| `/antrean/anjungan/pasien-baru`, `/pasien-lama`, `/checkin` | POST | `antrean.anjungan:create` |
| `/antrean/display` (panggilan terakhir dan jumlah menunggu) | GET | `antrean.display:read` |
| `/antrean/display/siaran` (SSE) | GET | `antrean.display:read` |
| `/antrean/display/suara` (`panggilan`, WAV; tanpa `panggilan` = contoh) | GET | `antrean.display:read` |
| `/antrean/display/jadwal` (jadwal praktik per poli) | GET | `antrean.display:read` |
| `/antrean/display/poli` (panggilan poli beserta nama pasien, saring `poli`) | GET | `antrean.displaypoli:read` |
| `/antrean/display/poli/siaran` (SSE, saring `poli`) | GET | `antrean.displaypoli:read` |
| `/antrean/display/poli/daftar` (poli yang bisa dipilih untuk satu TV) | GET | `antrean.displaypoli:read` |
| `/antrean/display/farmasi` (panggilan farmasi beserta nama pasien, saring `pos`) | GET | `antrean.displayfarmasi:read` |
| `/antrean/display/farmasi/siaran` (SSE, saring `pos`) | GET | `antrean.displayfarmasi:read` |
| `/antrean/display/farmasi/daftar` (pos farmasi yang bisa dipilih untuk satu TV) | GET | `antrean.displayfarmasi:read` |
| `/antrean/monitoring` (antrean yang sudah punya task; saring tanggal, `diubahSejak`; cursor) | GET | `antrean.monitoring:read` |
| `/antrean/monitoring/kirim-ulang`, `/antrean/task/:id/waktu` | POST, PATCH | `antrean.monitoring:update` |
| `/master/jadwal-dokter`, `/master/jadwal-dokter/:id` | GET, POST, PATCH, DELETE | `master.dokter:*` |
| `/master/jadwal-dokter/pilihan` (dokter dan poliklinik untuk jadwal baru) | GET | `master.dokter:create` |

Pendaftaran rawat jalan (`POST /kunjungan`) menerima `kodebooking` opsional. Nomor yang milik pasien lain, sudah dipakai, berbeda tanggal, atau menuju ruangan yang bukan poliklinik ditolak bersama seluruh pendaftarannya. Dokter pilihan di anjungan dipertahankan bila DPJP tidak dikirim. Bila antreannya belum punya dokter, DPJP wajib dikirim, karena BPJS menolak antrean tanpa dokter. Bila dokternya diganti, jadwal dan perkiraan jam dihitung ulang. Daftar dan detail kunjungan membawa `statusAntrean`, sehingga layar bisa membedakan booking dari pasien yang sudah datang.

`diubahSejak` mengembalikan antrean yang barisnya **atau task-nya** berubah sejak waktu itu, dan `updatedAt` di jawaban adalah yang terbaru dari keduanya. Status kirim BPJS karena itu ikut terbarui di papan tanpa memuat ulang semuanya.

Urutan panggil di loket pendaftaran: prioritas dulu, lalu siapa yang lebih dulu menunggu (`status_at`), bukan angka nomornya.

Ubah dan hapus memakai `expectedVersion`. Dua petugas yang memanggil bersamaan tidak akan mendapat pasien yang sama. Sesi loket yang tertinggal dari hari sebelumnya tidak bisa dipakai memanggil, dan ditutup otomatis saat loket itu dibuka lagi.

## 4. Anjungan

1. **Pasien baru** memilih cara bayar dan mendapat nomor loket dengan antrean terpendek untuk kelompoknya. Loket yang sedang dibuka dan melayani jenis pasiennya didahulukan, sehingga pasien lama tidak dikirim ke loket yang hanya memanggil pasien baru. Bila polinya sudah diketahui (pasien lama dan check-in), pos yang melayani poli itu didahulukan di antara loket yang dibuka.
   - `kesiapan` memberi `permintaanId` baru untuk tiap pasien, dan `pasien-baru` memakainya sebagai id antrean. Bila jawaban server hilang di jaringan dan pasien menekan lagi, yang kembali adalah nomor yang sama, bukan nomor kedua.
2. **Pasien lama** memasukkan No. RM, NIK, atau nomor kartu BPJS beserta tanggal lahir, lalu memilih jadwal.
   - Penjamin Umum dengan data lengkap langsung didaftarkan ke poli.
   - BPJS, asuransi, dan data yang belum lengkap diarahkan ke loket. Nomor dan loketnya terbit dalam satu transaksi, jadi tidak ada kuota yang terpakai bila semua loket sedang menolak nomor. Bila pendaftaran otomatis ditolak, alasannya tercatat di riwayat.
   - Surat kontrol hari itu dicocokkan dengan dokter dan kode poli BPJS. Hanya surat yang sudah bernomor BPJS yang dicatat sebagai kunjungan kontrol.
   - Bila tidak ada jadwal dokter hari itu, `slotId` dikirim `null` dan pasien mendapat nomor loket yang sudah membawa datanya.
   - Pasien yang sudah punya nomor dan memilih jadwal atau cara bayar lain ditolak dengan menyebut nomornya. Perubahan dilakukan di loket.
   - Pasien yang tinggal menunggu obat melihat nomornya, lalu bisa mendaftar ke poliklinik lain. Poli yang obatnya belum diambil tidak bisa dipilih lagi.
3. **Check-in** memakai kode booking, hanya untuk hari itu. Berlaku juga untuk kunjungan yang didaftarkan loket pada hari sebelumnya.

Kerangka layar (layar penuh, hitung mundur saat ditinggal, papan ketik, struk, menu petugas) dipakai bersama oleh anjungan pendaftaran dan anjungan farmasi ([RangkaApm](../src/components/antrean/apm/RangkaApm.tsx), [LayarNomor](../src/components/antrean/apm/LayarNomor.tsx), [usePermintaan](../src/components/antrean/apm/usePermintaan.ts)).

Anjungan pendaftaran satu reducer murni ([apmState](../src/components/antrean/apm/apmState.ts)) dan satu hook permintaan ([useAnjungan](../src/components/antrean/apm/useAnjungan.ts)): satu permintaan pada satu waktu, batas tunggu 15 detik, sentuhan diabaikan selama menunggu. Kuota atau jadwal yang berubah saat pasien memilih akan memuat ulang jadwal tanpa membuang pilihannya.

**Memindai QR.** Isian kode booking di kedua anjungan punya tombol **Pindai QR** yang membuka kamera mesin ([pindai/](../src/components/antrean/apm/pindai/)).

- Gambar dibaca di mesin itu dengan pustaka `jsqr`, tidak disimpan dan tidak dikirim. Kamera menyala hanya selama dialognya terbuka, paling lama 45 detik.
- Hanya QR yang berisi kode booking yang diterima. QR lain dijawab dengan pesan, dan kamera tetap membaca.
- Tombolnya tampil bila mesin punya kamera dan anjungan dibuka lewat `https` atau `localhost`, karena peramban menutup kamera untuk alamat lain. Menu petugas menyebut sebabnya bila tombol tidak tampil.
- Kamera depan, belakang, atau mati dipilih di Menu petugas dan tersimpan di mesin itu. Izin kamera diberikan sekali per mesin.
- Pemindai yang bekerja seperti papan ketik tetap bisa dipakai.

### Anjungan farmasi

`/ehis-antrian/apm/farmasi` ([ApmFarmasiPage](../src/components/antrean/apm/farmasi/ApmFarmasiPage.tsx)), dibuka dari tombol **Anjungan** di halaman Farmasi atau menu Antrean.

1. Layar awal langsung berisi isian kode booking. QR di struk dipindai dengan kamera mesin atau pemindai.
2. **Cari dengan nama** meminta nama dan tanggal lahir, lalu menampilkan kunjungan yang cocok (nama disamarkan, poli, dokter) untuk ditekan pasien. Satu kunjungan pun tetap harus ditekan, karena sebagian nama bisa cocok dengan pasien lain yang lahir di tanggal yang sama. Tombol kedua mencari dengan No. RM, NIK, atau nomor kartu BPJS beserta tanggal lahir.
3. Nomor `FA` terbit, struk tercetak, dan jumlah pasien di depannya ditampilkan.

### Antrean list

[useAntreanBerkala](../src/components/antrean/shared/useAntreanBerkala.ts) memuat perubahan selama tab terlihat dan memuat ulang semuanya tiap 10 menit. Data digabung menurut `version`, sehingga jawaban lama tidak menimpa hasil aksi petugas. Antrean list memakainya tiap 10 detik, Beranda tiap 30 detik (keduanya lewat [usePapanAntrean](../src/components/antrean/board/usePapanAntrean.ts)), dan Monitoring tiap 15 detik. Tanggalnya selalu disebut di permintaan, jadi layar yang dibiarkan terbuka semalaman memulai data baru sesudah pergantian hari.

Tanggal lain dipilih di kepala halaman dan disimpan di alamatnya (`?tanggal=YYYY-MM-DD`), paling jauh 90 hari ke depan seperti batas mendaftarkan. Hari lain hanya bisa dibaca dan dimuat lebih jarang: tidak ada tombol panggil, layani, hadir, maupun batal. Pasien yang sudah punya kunjungan diubah lewat **Buka kunjungan**.

Respon kedatangan membuka pendaftaran lewat `/ehis-registration/pasien/:noRm?antrean=<id>`. Dasbor pasien membaca antrean itu dari server, mengisi poli dan dokternya, lalu mengirim `kodebooking` saat kunjungan disimpan. Pasien baru dicatat di antreannya begitu No. RM terbit, jadi pendaftaran yang terputus bisa dilanjutkan tanpa membuat pasien kedua.

### Tab Antrean di modul Farmasi

Tab Antrean di `/ehis-care/farmasi` ([AntreanFarmasi](../src/components/farmasi/antrean/AntreanFarmasi.tsx)) memakai panel loket yang sama dengan Antrean list, dengan [useLoket](../src/components/antrean/board/useLoket.ts) sebagai aksi bersama. Datanya dimuat tiap 15 detik lewat `useAntreanBerkala`.

- Daftarnya dibagi empat tahap: dipanggil, siap diserahkan, menunggu telaah, dan selesai. Pembagian, urutan, dan pencariannya murni dan beruji ([antreanFarmasi.ts](../src/lib/antrean/farmasi/antreanFarmasi.ts)).
- Lama menunggu dihitung sejak pasien selesai di poli (task 5).
- Kartu di Worklist resep menampilkan nomor farmasinya, atau penanda **Belum ambil nomor** dengan tombol **Beri nomor** untuk pasien yang tidak bisa memakai anjungan. Saringan penanda yang sama menampilkan semuanya sekaligus. Resep IGD, rawat inap, dan kunjungan tanpa antrean tidak diberi penanda. Nomor yang diberikan petugas langsung tercetak, kecuali cetak otomatis dimatikan.
- Telaah resep rawat jalan yang pasiennya belum bernomor ditahan oleh [DialogTanpaNomor](../src/components/farmasi/antrean/DialogTanpaNomor.tsx): **Berikan nomor** atau **Tunda dulu**. Syaratnya satu fungsi murni, `tahanTelaah`: resep berstatus Diterima dan antrean hari ini belum bernomor farmasi. Worklist memakai antrean yang sudah dimuat; halaman resep mencari sendiri lewat `GET /antrean?kunjunganId=`, sehingga tautan langsung dan tab baru ikut tertahan.
- Penahanan ini hanya di layar. `POST /farmasi/resep/:id/telaah` tidak memeriksa nomor, dan halaman resep terbuka seperti biasa bila antreannya tidak bisa dibaca. Alasan dan pilihan lainnya ada di GF-34 pada [GAP-ANTRIAN-FARM](GAP-ANTRIAN-FARM.md#perlu-keputusan).
- Dialog tidak bisa ditutup selama nomor sedang diterbitkan, supaya nomor yang terbit atau pesan gagalnya selalu terlihat petugas.
- Pasien yang 30 menit sesudah pemeriksaan belum mengambil nomor padahal resepnya berjalan disorot di atas daftar.
- Kepala rekam medis rawat jalan memeriksa nomornya tiap 30 detik sampai pasien mengambilnya ([useTungguNomorFarmasi](../src/components/rawat-jalan/useTungguNomorFarmasi.ts)).
- Tab ini hanya tampil bagi pemegang `antrean.farmasi:read` dan `antrean.antrean:read`.

### Monitoring

[Monitoring](../src/components/antrean/monitoring/MonitoringPage.tsx) menampilkan kiriman task satu hari, bawaannya hari ini. Tanggal lain disimpan di alamat halaman (`?tanggal=YYYY-MM-DD`).

- Hitungannya satu berkas murni dengan uji: [monitoring.ts](../src/lib/antrean/monitoring/monitoring.ts). Kepatuhan = task yang diterima BPJS dibagi task yang wajib dikirim. Task `tertahan` dan `dilewati` tidak dihitung.
- **Perlu dikirim ulang** mencakup task yang gagal dan koreksi waktu yang tidak diterima BPJS. Keduanya bisa dikirim ulang per task, per antrean, atau sekaligus untuk tanggal yang sedang dibuka.
- **Koreksi waktu** diketik sebagai jam, harus berada di antara task sebelum dan sesudahnya, dan wajib beralasan. Aturannya dipakai bersama oleh layar dan server ([waktuTask](../src/lib/antrean/aturan/waktuTask.ts)). Pelaku, alasan, serta waktu lama dan baru tercatat di `antrean.riwayat`.
- Kirim ulang dan koreksi hanya tampil untuk `antrean.monitoring:update`.

### Beranda

[Beranda](../src/components/antrean/beranda/AntrianBerandaPage.tsx) menghitung ringkasannya di peramban dari daftar antrean yang sama dengan Antrean list, tanpa endpoint ringkasan sendiri. Hitungannya murni dan beruji di [src/lib/antrean/beranda/](../src/lib/antrean/beranda/).

- Isi mengikuti izin. Tanpa `antrean.antrean:read` (akun Anjungan dan Display) yang tampil hanya tombol layar, tanpa permintaan data. Kartu loket butuh `antrean.loket:read` dan `antrean.pengaturan:read`.
- **Perlu ditindaklanjuti** menyorot: semua loket menolak nomor, pasien menunggu 30 menit lebih (merah dari 60 menit), task gagal atau lebih dari 15 menit belum terkirim, loket yang belum dibuka padahal ada antreannya, nomor yang tidak datang sesudah dipanggil ulang, pasien farmasi yang lama belum mengambil nomor, booking yang lewat jam layanan, dan kunjungan rawat jalan hari sebelumnya yang belum selesai.
- Keterlambatan kirim diukur dari `task.antre_at`, yaitu saat task mulai bisa dikirim. Task pasien baru yang tertahan sampai pendaftaran selesai tidak langsung dianggap terlambat.

### Pengaturan dan jadwal dokter

Pengaturan (`/ehis-antrian/pengaturan`) mengatur pos pendaftaran, pos farmasi, loket, dan poli. Pos farmasi memilih depo yang dilayani, dan tidak memilih poli, kelompok pasien, maupun huruf loket. Layanan pos tidak bisa diganti sesudah dibuat. Jadwal dokter diisi di Master → Jadwal Dokter, dan halaman antrean hanya membacanya.

- **Huruf loket** pendaftaran yang sudah dipakai loket lain ditukar dalam satu transaksi. `FA` tidak bisa dipakai karena milik nomor farmasi. Nomor yang sudah tercetak tidak berubah, dan hitungan tiap huruf berlanjut di loket barunya.
- **Pos baru** bisa langsung dibuat dengan 0 sampai 20 loket, hurufnya dipilih otomatis. Pos yang masih punya loket tidak bisa dihapus.
- **Loket** yang sedang dibuka atau masih punya pasien menunggu tidak bisa dihapus.
- **Jadwal** yang sesinya sudah dipakai antrean tidak bisa dihapus, jadi statusnya diubah menjadi Nonaktif. Sesi yang dihapus dari jadwal disimpan sebagai terhapus karena antrean lama masih menunjuknya.
- **Sesi yang diubah** ([rencanaSlot](../src/lib/master/jadwalDokter/rencanaSlot.ts)): jam dan kuota yang berubah berlaku juga untuk nomor yang sudah terbit di sesi itu. Sesi yang pindah hari menjadi sesi baru, jadi nomor yang sudah terbit tetap di hari lamanya. Sesi terhapus yang ditambahkan lagi dengan jam beririsan dipulihkan, sehingga kuota yang sudah terpakai tetap terhitung.
- Sesi yang bertabrakan di jadwal yang sama ditolak server. Tabrakan dengan jadwal dokter itu di poliklinik lain hanya diperingatkan di layar.
- Jadwal yang diubah petugas bersumber `Manual`, supaya tarikan HFIS nanti bisa membedakannya.
- **Struk** (tab sendiri): cetak otomatis dan lebar kertas 58 atau 80 mm. Pengaturannya tersimpan di peramban komputer itu, bukan di server, dan dipakai bersama oleh anjungan, tab Antrean di modul Farmasi, dan cetak ulang struk.

Kedua halaman memakai dua hook yang sama. [useMuat](../src/hooks/useMuat.ts) memuat data dan membatalkan permintaan lama. Isi awal dari server tetap dimuat ulang saat halaman dibuka, karena tombol Kembali di peramban bisa memunculkan salinan lama. [useKirim](../src/hooks/useKirim.ts) menampilkan perubahan seketika, mengirimnya satu per satu supaya `expectedVersion` tidak bentrok dengan perubahan sendiri, dan mengembalikan tampilan bila server menolak. Form hanya mengirim isian yang benar-benar diubah ([hanyaUbahan](../src/lib/core/ubahan.ts)), jadi menyimpan ulang sesudah bentrok tidak menimpa isian lain milik pengguna lain.

### Display

Alur satu panggilan:

1. Petugas memanggil. Status, task, dan riwayat disimpan dalam satu transaksi, dan `pg_notify` ikut di transaksi itu. PostgreSQL mengirimkannya hanya bila transaksinya jadi, sehingga layar tidak pernah mengumumkan panggilan yang batal tersimpan.
2. [siaranDisplay](../src/lib/services/antrean/siaranDisplay.ts) mendengarkan lewat satu koneksi `LISTEN` untuk semua layar. Koneksi itu dibuka saat layar pertama tersambung dan dilepas saat layar terakhir pergi. Pemberitahuan yang datang beruntun digabung, lalu isi dibaca ulang dan dikirim bila berbeda.
3. Layar menerima isi lengkap, bukan potongan perubahan, jadi tidak perlu mengejar peristiwa yang terlewat.
4. Layar membunyikan bel ([bell-antrian.mp3](../public/ringtone/bell-antrian.mp3)), lalu nomornya dibacakan. Beberapa panggilan sekaligus diumumkan satu per satu.

Yang menjaga layar tetap benar:

- Setiap menyambung, layar memuat `/antrean/display` lebih dulu. Permintaan itu juga memperpanjang sesi, karena aliran SSE tidak bisa melakukannya sendiri. Server menutup aliran tiap 15 menit supaya izinnya diperiksa ulang.
- Server mengirim detak tiap 20 detik. Layar yang tidak menerima apa pun selama 50 detik menyambung ulang. Bila SSE diblokir proxy, layar tetap terbarui lewat pemuatan ulang.
- Server membaca ulang isi tiap 60 detik, sehingga layar tetap berjalan walaupun koneksi `LISTEN` putus.
- Panggilan yang lebih tua dari 60 detik ditampilkan tanpa diumumkan. Layar yang baru dibuka juga tidak mengumumkan panggilan lama.
- Peramban menolak suara sebelum halaman disentuh. Layar menampilkan petunjuknya sampai suara menyala. Di mini PC, jalankan Chrome dengan `--autoplay-policy=no-user-gesture-required` supaya tidak perlu disentuh.

Panel utama menampilkan panggilan terbaru yang pasiennya belum dilayani. Bila semuanya sudah dilayani, panel itu berganti keterangan menjadi "Panggilan terakhir".

Tiap TV memilih panggilan yang ditampilkan (pendaftaran, poliklinik, farmasi, atau semua) di Atur tampilan. Pilihannya tersimpan di TV itu.

#### Display poliklinik

`/ehis-antrian/display/poli` memakai kerangka layar yang sama ([LayarAntrean](../src/components/antrean/display/LayarAntrean.tsx)) dengan isi khusus poli: nomor poli, **nama pasien**, poliklinik, dan dokternya.

- Tiap TV memilih satu atau beberapa poli di Atur tampilan. Tanpa pilihan, semua poli ditampilkan. Jadwal dokter ikut tersaring.
- Pilihan dicocokkan dengan daftar poli terbaru ([pilihanTempat](../src/lib/antrean/display/pilihanTempat.ts)). Poli yang sudah tidak ada diabaikan. Bila tidak ada pilihan yang tersisa, layar kosong dan meminta petugas memilih lagi. Layar itu tidak beralih ke semua poli, supaya nama pasien poli lain tidak tampil di sana. Layar farmasi memakai aturan yang sama untuk posnya.
- Pilihan poli dikirim sebagai saringan ke server, jadi nama pasien poli lain tidak pernah sampai ke TV itu. Layar menunggu pilihan tersimpannya terbaca sebelum meminta data.
- Nama tampil lengkap. Suara hanya membacakan nomor dan tujuannya, tidak menyebut nama.
- Siarannya satu untuk semua TV poli dan disaring per TV, sehingga jumlah kueri tidak bertambah menurut jumlah layar.
- Layar umum `/ehis-antrian/display` tidak berubah dan tetap tanpa nama.

#### Display farmasi

`/ehis-antrian/display/farmasi` memakai kerangka yang sama dengan isi nomor farmasi, **nama pasien**, dan loket farmasinya. Suaranya juga hanya membacakan nomor dan loket.

- Tiap TV memilih satu atau beberapa pos farmasi di Atur tampilan, dengan komponen yang sama dengan layar poliklinik ([LayarPerTempat](../src/components/antrean/display/LayarPerTempat.tsx)). Panggilan dan jumlah menunggu ikut tersaring di server. Tanpa pilihan, semua pos ditampilkan. Pasien tanpa nomor farmasi tidak ditampilkan.
- Izinnya sendiri (`antrean.displayfarmasi`). Akun Apoteker tidak bisa membuka layar ini, jadi TV memakai akun berperan `DisplayFarmasi`.

Dua hal pada infrastruktur:

- Proxy di depan aplikasi tidak boleh menahan (*buffering*) jawaban `/antrean/display/siaran`. Nginx mengikuti header `X-Accel-Buffering: no` yang sudah dikirim.
- `LISTEN` membutuhkan koneksi langsung ke PostgreSQL. Bila `DATABASE_URL` melewati PgBouncer mode transaksi, pemberitahuan tidak sampai dan layar hanya terbarui tiap 60 detik.

### Suara panggilan

[Piper](https://github.com/OHF-Voice/piper1-gpl) berjalan sebagai proses terpisah di mesin server dan hanya mendengarkan di `127.0.0.1`. Aplikasi memanggilnya lewat HTTP ([piper.ts](../src/lib/suara/piper.ts)).

- Peramban hanya mengirim id panggilan. Teksnya disusun server dari panggilan hari itu, jadi layar tidak bisa dipakai untuk membacakan teks lain.
- Suara yang sama untuk beberapa TV dibuat sekali. Server menyimpan 48 suara terakhir di memori.
- Bila Piper mati atau belum diatur, nomor dibacakan suara bahasa Indonesia milik peramban. Bila itu juga tidak ada, hanya bel yang berbunyi. Atur tampilan menyebutkan suara mana yang sedang dipakai.
- "Loket" diberi lafal khusus karena Piper membacanya dengan e pepet. Kata lain yang salah lafal ditambahkan di daftar `LAFAL`.

**Lisensi, perlu diputuskan sebelum dipakai di rumah sakit.** Program Piper berlisensi GPL-3.0-or-later dan dijalankan terpisah dari EHIS. Satu-satunya suara bahasa Indonesia yang disediakan, `id_ID-news_tts-medium`, dilatih dari data berlisensi CC BY-NC-SA 4.0 yang melarang pemakaian komersial, dan suara itu tidak ada di daftar suara Piper yang boleh dipakai komersial. Pilihannya: meminta kajian hukum, melatih suara sendiri dari rekaman petugas, atau memakai suara peramban.

## 5. Pengiriman ke BPJS

[taskKirimService](../src/lib/services/antrean/taskKirimService.ts) berjalan di server setiap `ANTREAN_TASK_INTERVAL_MS` (bawaan 30000, `0` = mati).

- Setiap antrean mengirim satu task per putaran, berurutan. `antrean/add` dikirim lebih dulu, kecuali untuk booking Mobile JKN.
- `tertahan`: poli atau dokter belum diisi, atau pasiennya BPJS dan polinya belum punya kode BPJS. Mengisi kode poli BPJS di Pengaturan melepas semua task yang tertahan karenanya. Monitoring menyebutkan data mana yang ditunggu. `gagal`: ditolak BPJS atau data kurang, alasannya ada di `galat`.
- Gangguan jaringan diulang dengan jeda 1 sampai 30 menit, paling banyak 8 kali.
- Antrean yang batal sebelum dikenal BPJS tidak dikirim (`dilewati`). Begitu juga antrean pasien Umum ke poli yang kode BPJS-nya dikosongkan di Pengaturan.
- Koreksi waktu harus tetap pada tanggal antreannya. Kirim ulang tanpa pilihan berlaku untuk hari ini, sedangkan task yang dipilih dikirim ulang dari tanggal mana pun.
- Koreksi waktu yang tidak diterima BPJS tetap `terkirim` dengan alasan di `galat`, sehingga task berikutnya tidak tertahan. Monitoring menampilkannya sebagai "Koreksi belum diterima" dan kirim ulang berlaku juga untuknya.
- Mengikuti `BPJS_MODE`. Pada mode `mock` tidak ada panggilan keluar. Kolom `didaftarkan_mode` dan `task.mode` mencatat mode saat diterima, dan antrean didaftarkan ulang bila modenya berubah.
- Ganti `BPJS_MODE` di luar jam pelayanan. Task yang sudah terkirim pada mode lama tidak dikirim ulang.

**Belum diuji ke BPJS:** payload `antrean/add` ([payloadTambah](../src/lib/services/antrean/payloadTambah.ts)) disusun tanpa contoh resmi di repo, jadi perlu dicocokkan dengan dokumen Antrean RS dan diuji di sandbox. Payload `antrean/updatewaktu` sesuai [TODO-ANTREAN.md](../.docs/TODO-ANTREAN.md), tetapi field `jenisresep` untuk farmasi dan `antrean/farmasi/add` (nomor antrean farmasi) belum dikirim.

## 6. Keamanan

| Risiko | Penjaga |
|---|---|
| Menebak data pasien lewat anjungan | nomor dan tanggal lahir harus cocok, jawaban galat sama untuk semua sebab, nama disamarkan, 8 percobaan per nomor per 15 menit, 120 permintaan per akun per 10 menit. Hitungannya di database (`antrean.percobaan`), jadi berlaku untuk semua proses dan bertahan saat aplikasi dijalankan ulang. Nomor pasien hanya disimpan sebagai hash |
| Melihat siapa yang berobat lewat anjungan farmasi | nama atau nomor harus disertai tanggal lahir, hanya kunjungan poli hari itu, nama yang kembali disamarkan, tanpa isi resep dan No. RM, 20 pencarian per nama dan 8 per nomor per 15 menit, 120 permintaan per akun per 10 menit |
| Mesin anjungan atau TV dibuka orang lain | peran `Anjungan`, `AnjunganFarmasi`, `Display`, `DisplayPoli`, dan `DisplayFarmasi` hanya punya izin untuk layarnya sendiri, halaman dan API sama-sama memeriksa. Kelimanya `unit_scoped`, jadi tidak membuka rekam medis lintas unit bila ditambahkan ke akun klinis |
| Kode booking ditebak | 6 karakter acak dari `crypto.randomInt`, hanya berlaku hari itu, dibatasi per akun |
| Petugas loket membatalkan kunjungan yang sudah dilayani lewat Tidak hadir | butuh `registration.kunjungan:update`, dan server menghitung ulang catatan klinis di dalam transaksinya. SEP yang masih terbit juga menahan |
| Nama pasien tampil di layar umum | `/antrean/display` dan siarannya hanya mengembalikan nomor dan tujuan. Nama hanya ada di `/antrean/display/poli` dan `/antrean/display/farmasi`, masing-masing dengan izin tersendiri, tanpa No. RM, nama obat, NIK, penjamin, atau keluhan |
| Petugas farmasi memanggil atau menutup loket pendaftaran, dan sebaliknya | izin terpisah (`antrean.farmasi`, `antrean.loket`), dan server memeriksa layanan sesi loketnya. Sesi milik layanan lain dijawab tidak ditemukan |
| Server suara dipakai untuk membacakan teks sembarang | teks disusun server dari id panggilan hari ini, Piper hanya mendengarkan di `127.0.0.1` |
| Koneksi siaran menumpuk | paling banyak 100 layar per proses, layar yang tidak lagi membaca diputus, aliran berumur 15 menit |
| Riwayat diubah | trigger database, nama petugas diambil dari sesi |
| NIK dan nomor kartu bocor | dicari lewat hash, didekripsi hanya saat menyusun kiriman, tidak ditulis ke log |

## 7. Pemasangan

Kesepuluh migrasi dan seed sudah terpasang di database pengembangan (2026-12-24). Untuk lingkungan lain:

```bash
npx prisma db execute --file prisma/migrations/20261223120000_antrean/migration.sql
npx prisma migrate resolve --applied 20261223120000_antrean
npx prisma db execute --file prisma/migrations/20261223130000_rbac_antrean/migration.sql
npx prisma migrate resolve --applied 20261223130000_rbac_antrean
npx prisma db execute --file prisma/migrations/20261223140000_antrean_task_antre_at/migration.sql
npx prisma migrate resolve --applied 20261223140000_antrean_task_antre_at
npx prisma db execute --file prisma/migrations/20261223150000_antrean_nomor_poli/migration.sql
npx prisma migrate resolve --applied 20261223150000_antrean_nomor_poli
npx prisma db execute --file prisma/migrations/20261223160000_rbac_antrean_display_poli/migration.sql
npx prisma migrate resolve --applied 20261223160000_rbac_antrean_display_poli
npx prisma db execute --file prisma/migrations/20261223170000_antrean_farmasi/migration.sql
npx prisma migrate resolve --applied 20261223170000_antrean_farmasi
npx prisma db execute --file prisma/migrations/20261223180000_rbac_antrean_farmasi/migration.sql
npx prisma migrate resolve --applied 20261223180000_rbac_antrean_farmasi
npx prisma db execute --file prisma/migrations/20261224120000_antrean_farmasi_anjungan/migration.sql
npx prisma migrate resolve --applied 20261224120000_antrean_farmasi_anjungan
npx prisma db execute --file prisma/migrations/20261224130000_rbac_anjungan_farmasi/migration.sql
npx prisma migrate resolve --applied 20261224130000_rbac_anjungan_farmasi
npx prisma db execute --file prisma/migrations/20261224140000_antrean_celah_farmasi/migration.sql
npx prisma migrate resolve --applied 20261224140000_antrean_celah_farmasi
npx prisma generate
node --env-file=.env prisma/scripts/seed-antrean.mts
```

- Terapkan migrasi izin bersama kodenya. Menu Antrean sekarang memakai `antrean.view`, dan tanpa migrasi itu petugas loket kehilangan menunya.
- Seed mengisi pos pendaftaran, pos farmasi (2 loket), dan kode poli, masing-masing hanya bila belum ada. Pemasangan yang sudah berjalan cukup menjalankannya sekali lagi untuk mendapat pos farmasi. Jadwal dokter diisi di Master → Jadwal Dokter. Tanpa jadwal, anjungan hanya memberi nomor loket.
- `20261224120000` mengosongkan nomor farmasi lama (`G-01` dan sejenisnya) dan huruf loket farmasi. Jalankan di luar jam pelayanan.
- Akun anjungan dan layar TV dibuat di Master → Pengguna dengan peran `Anjungan`, `AnjunganFarmasi`, `Display` (layar umum), `DisplayPoli` (layar poliklinik), dan `DisplayFarmasi` (layar farmasi).

Suara panggilan membutuhkan Python 3.9 atau lebih baru di mesin server:

```bash
npm run suara:pasang
npm run suara:jalan
```

Lalu isi `.env` dan jalankan ulang aplikasi:

```
PIPER_URL=http://127.0.0.1:5000
```

- `suara:pasang` membuat lingkungan Python di `.piper/` dan mengunduh suara 63 MB. Unduhan yang putus dilanjutkan, dan isinya dicocokkan dengan SHA-256.
- `suara:jalan` harus terus berjalan, jadi daftarkan sebagai layanan sistem di server. Piper memakai sekitar 240 MB RAM dan membuat satu kalimat dalam 0,1 sampai 0,3 detik.
- Port lain diatur dengan `PIPER_PORT` saat menjalankan, dan lokasi Python dengan `PIPER_PYTHON` saat memasang.

## 8. Belum ada

Daftar tugasnya, termasuk persiapan pemasangan, ada di [TODO-ANTREAN.md](../.docs/TODO-ANTREAN.md#sisa-pekerjaan). Yang berkaitan dengan server:

- Celah yang masih terbuka di antrean farmasi (tebus resep di hari lain, `antrean/farmasi/add`, Mobile JKN), booking, dan pembatalan kunjungan ada di [GAP-ANTRIAN-FARM.md](GAP-ANTRIAN-FARM.md).
- Sesi login yang bertahan semalaman untuk TV dan anjungan, penanda prioritas selain pasien baru, cuti dokter per tanggal, dan laporan per periode. Rinciannya di [TECH_DEBT.md](../TECH_DEBT.md) "Modul Antrean: temuan 2026-12-25".
- Riwayat koreksi waktu sudah tercatat, tetapi belum ditampilkan di Monitoring.
- Padanan kode poli BPJS di Referensi masih daftar contoh ([refMock](../src/lib/antrean/refMock.ts)), padahal kode yang dipakai server diatur di Pengaturan → Poli.
- Web service yang dipanggil Mobile JKN (`x-token`), sehingga booking bersumber `MJKN` belum bisa masuk.
- Rujukan V-Claim dan SEP otomatis di anjungan. Pasien BPJS lama selalu lewat loket.
- Jadwal susulan: antrean yang didaftarkan saat dokternya belum punya jadwal hari itu tetap `gagal` dikirim meskipun jadwalnya diisi kemudian.
- Tarik jadwal dan kuota dari HFIS (kolom `sumber` dan `synced_at` sudah disiapkan).
- Penyamaran nama per TV untuk poli yang sensitif, misalnya kesehatan jiwa. Layar poliklinik menampilkan nama lengkap untuk semua poli.
- DPJP kunjungan yang sudah terdaftar belum bisa diganti, jadi dokter di layar poliklinik mengikuti pilihan saat pendaftaran.
- Antrean list masih memuat perubahan tiap 10 detik, belum memakai siaran.
- Kunjungan yang dibatalkan ikut membatalkan antreannya, jadi pasien perlu mengambil nomor baru.
