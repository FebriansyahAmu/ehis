# Celah antrean farmasi rawat jalan

Daftar hal yang belum tertangani di alur antrean farmasi, beserta akibatnya dan usulan perbaikannya. Untuk pengembang EHIS dan penanggung jawab alur farmasi rawat jalan.
Cara kerja yang sudah jadi ada di [BACKEND-ANTREAN.md](BACKEND-ANTREAN.md#antrean-farmasi).

Status 2026-12-24, branch `feat/antrean-farmasi-api`.

## Alur yang berlaku

1. Pasien didaftarkan di loket atau anjungan dan menerima **kode booking** di struknya.
2. Dokter memeriksa dan mengirim resep.
3. Di **anjungan farmasi** (`/ehis-antrian/apm/farmasi`) pasien memasukkan kode booking, atau nama dan tanggal lahir.
4. Bila kunjungannya hari ini dan resepnya sudah dikirim, nomor `FA-001` terbit dan tercetak.
5. Petugas menelaah resep. Pasien yang resepnya sudah ditelaah bisa dipanggil ke loket farmasi mana pun.
6. Resep terakhir diserahkan, antreannya selesai sendiri.

## Perlu keputusan

Empat hal ini dipilih saat fiturnya dibangun dan sudah berjalan. Farmasi dan manajemen perlu menyetujui atau menggantinya.

| Kode | Pilihan sekarang | Alasan | Bila ingin lain |
|---|---|---|---|
| GF-01 | Mencari dengan nama harus disertai tanggal lahir | Layar anjungan terbuka untuk umum. Dengan nama saja, siapa pun bisa melihat siapa yang berobat ke poli mana. Dua penanda identitas juga syarat Sasaran Keselamatan Pasien 1 | Nama saja, dengan akibat itu diterima rumah sakit |
| GF-02 | Nomor boleh diambil sebelum dokter menekan Selesaikan, asal resepnya sudah dikirim. Task 5 BPJS (selesai poli) dicatat saat nomor diambil | Pasien sering sudah keluar ruangan sebelum kunjungannya diselesaikan di sistem | Wajibkan kunjungan selesai lebih dulu. Pasien akan ditolak anjungan bila dokternya belum menyelesaikan |
| GF-03 | Panggil berikutnya hanya mengambil pasien yang resepnya sudah ditelaah, prioritas lebih dulu, lalu nomor terkecil | Pasien tidak dipanggil sebelum obatnya mulai disiapkan. Akibatnya `FA-005` bisa dipanggil sebelum `FA-003` | Urut nomor tanpa melihat telaah |
| GF-04 | Satu urutan `FA` untuk semua loket dan semua jenis resep | Mengikuti permintaan `FA-001`, `FA-002`, dan seterusnya | Awalan terpisah untuk racikan, yang lebih lama disiapkan |

## Celah

Tingkat: **T** pasien tidak bisa dilayani lewat alur ini · **S** petugas perlu langkah tambahan · **R** ketidaknyamanan kecil.

### Pasien yang tidak bisa mengambil nomor

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-05 | T | Kunjungan kedua di hari yang sama saat antrean pertamanya belum selesai. Satu pasien hanya punya satu antrean aktif per hari, jadi poli kedua tidak mendapat nomor dan kode booking | Resep dari poli kedua tidak bisa diambil lewat anjungan. Kartunya tampil tanpa keterangan nomor dan dilayani langsung | Aturan satu antrean aktif diubah menjadi per pasien per poli |
| GF-06 | T | Kunjungan ke poliklinik yang belum diatur di Pengaturan → Poli | Sama seperti GF-05 | Kunjungan tanpa antrean diberi nomor farmasi langsung dari kunjungannya, atau semua poli wajib diatur |
| GF-07 | S | Resep baru ditebus keesokan harinya | Kode booking ditolak karena bukan untuk hari ini. Dilayani langsung | Putuskan masa berlaku tebus resep, lalu terbitkan nomor pada tanggal penebusan |
| GF-08 | R | Data pasien tanpa tanggal lahir atau namanya berbeda ejaan | Tidak ditemukan lewat nama. Pakai kode booking, atau petugas menekan Beri nomor di kartu resep | Cari dengan No. RM sebagai pilihan ketiga |

### Pemakaian anjungan

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-09 | S | Struk pendaftaran hanya memuat kode booking berupa teks | Pasien mengetik 12 karakter. Isiannya sudah menerima pemindai, tetapi struknya belum bisa dipindai | QR kode booking di struk. Perlu pustaka pembuat QR |
| GF-10 | S | Struk hilang atau pasien didaftarkan di loket tanpa struk | Kode booking terlihat di kepala rekam medis rawat jalan, tetapi struknya hanya bisa dicetak dari layar hasil pendaftaran. Pasien memakai nama | Tombol cetak ulang struk di detail kunjungan |
| GF-11 | R | Nomor yang diberikan petugas dari kartu resep | Tidak tercetak sendiri. Dicetak dari tab Antrean | Cetak langsung sesudah Beri nomor |
| GF-12 | R | Pembatas percobaan disimpan di memori proses | Hitungan mulai lagi saat aplikasi dijalankan ulang, dan tidak dibagi bila ada lebih dari satu proses | Penyimpanan bersama, sekaligus untuk anjungan pendaftaran |

### Pelayanan di farmasi

| Kode | Tingkat | Keadaan | Akibat dan jalan keluar sekarang | Usulan |
|---|:---:|---|---|---|
| GF-13 | S | Pasien tidak pernah mengambil nomor | Tidak muncul di tab Antrean dan layar. Terlihat di Worklist resep dengan penanda **Belum ambil nomor** | Pengingat untuk resep yang lewat batas waktu tanpa nomor |
| GF-14 | S | Pasien sudah dipanggil tetapi tidak datang | Belum ada tanda tidak hadir. Tetap di daftar sampai obatnya diserahkan atau resepnya dibatalkan | Aksi Lewati yang memindahkan pasien ke akhir urutan |
| GF-15 | S | Rumah sakit dengan beberapa depo rawat jalan | Semua depo berbagi satu urutan dan satu daftar panggil. Pasien bisa dipanggil depo yang tidak menyiapkan obatnya | Pos farmasi dipetakan ke depo, daftar panggil disaring menurut depo resep |
| GF-16 | R | Pasien mengambil nomor saat rekam medisnya terbuka di poli | Nomornya baru tampil di kepala rekam medis sesudah halaman dimuat ulang | Ikut siaran antrean yang sudah dipakai layar TV |
| GF-17 | S | Resep yang dikembalikan ke dokter tetap terhitung berjalan. Resep rawat jalan juga tidak bisa dibatalkan dokter, karena langsung berstatus Diterima sedangkan pembatalan hanya untuk status Menunggu | Resep yang dikembalikan dan tidak pernah diganti membuat antreannya tidak pernah selesai | Izinkan dokter membatalkan resep yang dikembalikan. Antreannya lalu selesai sendiri |

### BPJS

| Kode | Tingkat | Keadaan | Akibat | Usulan |
|---|:---:|---|---|---|
| GF-18 | S | `antrean/farmasi/add` (`nomorantrean`, `jenisresep`) belum dikirim | Peserta tidak melihat nomor farmasinya di Mobile JKN. Task 6 dan 7 tetap dikirim | Dikirim saat nomor `FA` terbit. Jenis resep racikan atau non-racikan perlu diturunkan dari isi resep |
| GF-19 | S | `POST /antrean-farmasi` yang dipanggil Mobile JKN belum ada | Nomor farmasi belum bisa diambil dari ponsel | Pembungkus tipis di atas layanan yang dipakai anjungan ([nomorFarmasiService](../src/lib/services/antrean/nomorFarmasiService.ts)), masukannya sama yaitu kode booking |

## Urutan yang disarankan

1. **GF-05** dan **GF-06**, karena pasiennya tidak bisa memakai anjungan sama sekali.
2. **GF-09**, karena mengetik 12 karakter adalah langkah terlama bagi pasien.
3. **GF-18**, bersama pengujian Antrean RS di sandbox BPJS.
4. **GF-14** dan **GF-15** sebelum dipakai di rumah sakit dengan beberapa depo.

## Belum diuji

- Anjungan farmasi di mesin layar sentuh, pencetakan 58 dan 80 mm, dan pemindai.
- Dua anjungan mengambil nomor pada saat bersamaan untuk pasien yang sama. Barisnya dikunci database dan angkanya unik per tanggal, tetapi belum dicoba dengan beban nyata.
