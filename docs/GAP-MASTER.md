# Celah modul Master

Daftar celah di modul Master (`/ehis-master`) dan data yang dipakai modul lain dari sana. Untuk pengembang EHIS dan pengelola data master rumah sakit.

Status 2026-12-30, branch `fix/dpjp-rawat-inap`: **5 dari 33 celah selesai**, dan MG-24 selesai sebagian. Sisanya menunggu ditinjau. MG-31 menghalangi petugas loket mendaftarkan kunjungan, jadi sebaiknya dikerjakan lebih dulu.

Tingkat: **T** pelayanan atau tagihan bisa salah · **S** petugas perlu langkah tambahan · **R** ketidaknyamanan kecil atau perapian.

## Daftar periksa

Selesai:

- [x] MG-01 Nama DPJP tidak tampil di Rawat Inap dan tidak bisa diganti di Revisi SPRI
- [x] MG-20 Beranda Master berisi angka contoh
- [x] MG-21 Deret saringan melebar keluar layar ponsel
- [x] MG-23 Layanan Unit membuat seluruh halaman bergulir ke samping
- [x] MG-28 Pencarian wilayah tidak menemukan 16 kota dan kabupaten

Menunggu ditinjau:

- [ ] MG-02 Daftar master berhenti di halaman pertama
- [ ] MG-03 Tindakan belum punya tarif Rawat Jalan
- [ ] MG-04 Tab Tindakan menampilkan tindakan semua ruangan
- [ ] MG-05 Penjamin & Kontrak tidak tersimpan
- [ ] MG-06 Discharge Klasifikasi, Operasional Klinis, dan Workflow Edukasi tidak tersimpan
- [ ] MG-07 Template Form tidak tersimpan
- [ ] MG-08 Skala Umum tidak tersimpan
- [ ] MG-09 Faskes Rujukan (PPK) tidak tersimpan
- [ ] MG-10 Mapping Penjamin × Ruangan tidak tersimpan
- [ ] MG-11 Kewenangan Klinis belum berfungsi
- [ ] MG-12 Masa berlaku SIP belum menahan apa pun
- [ ] MG-13 Batas dan sifat obat di katalog tidak dipakai saat resep
- [ ] MG-14 Isian katalog yang tidak dibaca modul lain
- [ ] MG-15 Pencarian KFA masih memakai daftar contoh
- [ ] MG-16 Kode faskes rumah sakit diganti kode contoh bila kosong
- [ ] MG-17 Dua belas halaman Master tanpa penjaga di halamannya
- [ ] MG-18 Perubahan master tidak mencatat siapa pengubahnya
- [ ] MG-19 Skor ICU dan bundle HAI tidak tersimpan (di luar Master)
- [ ] MG-22 Dokter tetap aktif sesudah pegawainya dinonaktifkan
- [ ] MG-24 Tarif Matrix mengirim satu permintaan per sel (Ketersediaan Farmasi sudah selesai)
- [ ] MG-25 Sub-tab Mapping Hub lain tidak memeriksa izin ubah di layar
- [ ] MG-26 Obat yang hanya ada di gudang tetap bisa diresepkan ke depo
- [ ] MG-27 Melepas obat dari depo tidak memeriksa sisa stoknya
- [ ] MG-29 Pilihan alamat tidak menjelaskan saat gagal dimuat atau kodenya sudah tidak ada
- [ ] MG-30 Versi data wilayah tidak tercatat
- [ ] MG-31 Peran Registrasi tidak bisa memuat ruangan dan dokter saat mendaftarkan kunjungan
- [ ] MG-32 SPRI baru masih bisa terbit dengan nama dokter yang tidak tertaut
- [ ] MG-33 Pilihan dokter lain masih menawarkan dokter yang sudah tidak aktif

## Berdampak ke pelayanan atau tagihan

| Kode | Tingkat | Celah | Akibat | Solusi | Contoh nyata |
|---|:---:|---|---|---|---|
| MG-31 | T | Dialog Daftarkan Kunjungan mengambil ruangan dari `GET /master/ruangan` dan dokter dari `GET /master/dokter` ([DetailUnit](../src/components/registration/patient/modals/daftar-kunjungan/DetailUnit.tsx)). Keduanya hanya boleh dibaca peran Admin, Dokter, dan Perawat | Petugas loket dengan peran Registrasi tidak bisa memilih poli, ruangan, tempat tidur, atau dokter, jadi kunjungan IGD, Rawat Jalan, dan Rawat Inap tidak bisa didaftarkan. Tidak terlihat bila diuji dengan akun administrator | Sediakan pilihan ruangan dan dokter untuk loket dengan izin `registration.kunjungan:read`, seperti `GET /bpjs/dpjp-tersedia`. Izin master tidak perlu ditambah, karena petugas loket tidak perlu membuka data master | Petugas loket baru mendapat peran Registrasi. Pasien pertama sudah di depan loket, tetapi daftar polikliniknya gagal dimuat |
| MG-32 | S | [Form penerbitan SPRI](../src/components/igd/tabs/pasienPulang/SPRIPanel.tsx) mengisi DPJP dengan nama dokter dari kunjungan. Bila nama itu tidak ada di daftar dokter ruangan, atau daftarnya gagal dimuat, SPRI tetap terbit dengan nama saja. Gagal muat di [SpriIssuePanel](../src/components/shared/spri/SpriIssuePanel.tsx) juga tidak ditampilkan | Kode dokter dan poli ke BPJS terkirim kosong. Petugas admisi baru melihat peringatannya di Revisi SPRI | Wajibkan dokter dari daftar di layar dan server, dan tampilkan galat dengan tombol Coba lagi | Dokter jaga IGD belum ditugaskan ke ruangan IGD. SPRI-nya terbit atas namanya, tetapi ditolak BPJS karena kode dokternya kosong |
| MG-33 | S | Pilihan dokter di Terbitkan SEP, Update SEP, dan surat kontrol masih memuat dokter yang sudah tidak aktif atau sedang cuti. Server juga menerimanya | Pasien dijadwalkan kontrol ke dokter yang sudah tidak praktik | Saring dengan `aktif` dari `dpjp-tersedia` seperti Revisi SPRI, tetapi dokter yang sudah tersimpan tetap ditampilkan. **Perlu keputusan:** apakah dokter cuti boleh dipilih untuk tanggal sesudah cutinya | Dokter jantung berhenti praktik bulan lalu. Surat kontrol pasien pulang masih terbit atas namanya |
| MG-02 | T | Halaman Master dan Mapping Hub memuat satu halaman data saja, dan pencariannya hanya mencari di data yang sudah dimuat. Batasnya: dokter dan pegawai 50 · penugasan 100 · tindakan dan lab 200 · obat, BMHP, dan keperawatan 300 · radiologi 500 · tarif 2.000. Layanan Unit dan Ketersediaan Farmasi sudah memuat semuanya | Data ke-51 dan seterusnya tidak terlihat, tidak bisa dicari, dan bisa dikira belum ada | Pencarian dan saringan di server seperti halaman Pengguna, dengan tombol Muat lagi. Mapping Hub memuat per ruangan atau per kategori | Rumah sakit punya 420 obat. Obat ke-301 tidak ditemukan di katalog, lalu dibuat lagi. Stok dan harganya terpecah di dua baris |
| MG-03 | T | Tidak satu pun tindakan punya tarif Rawat Jalan (0 dari 3), dan tindakan tidak memakai tarif IGD sebagai cadangan seperti lab dan radiologi | Tindakan di poli tercatat tanpa harga dan tidak menambah tagihan | Isi tarif Rawat Jalan di Mapping Hub → Tarif. Beranda sekarang menandainya. **Perlu keputusan:** bolehkah tindakan tanpa harga disimpan | Dokter bedah menjahit luka di poli. Tindakannya tercatat, tetapi pasien hanya membayar administrasi |
| MG-04 | S | Tab Tindakan dan Informed Consent mengambil semua tindakan yang dipakai di ruangan mana pun, tanpa menyaring ruangan pasien. Server juga tidak memeriksanya saat tindakan disimpan. Tindakan yang hanya dipetakan ke ruangan yang sudah nonaktif ikut ditawarkan | Tindakan yang tidak dilayani di ruangan itu tetap bisa dipilih, dan pengaturan tindakan di Layanan Unit tidak berpengaruh | Kirim ruangan kunjungan ke `GET /master/tindakan-tersedia`, saring ruangan aktif, lalu periksa lagi di server saat disimpan. **Perlu keputusan:** disembunyikan, atau tampil dengan tanda | Kateterisasi jantung hanya dicentang untuk IGD dan Rawat Inap, tetapi tetap muncul di pilihan poli umum |
| MG-11 | T | [Kewenangan Klinis](../src/components/master/mapping/kewenangan) memakai daftar tindakan contoh, tidak tersimpan, dan tidak diperiksa saat tindakan dicatat | Tidak ada yang menahan atau mengingatkan bila tindakan dikerjakan di luar kewenangan klinis dokternya | Simpan rincian kewenangan klinis per dokter beserta masa berlakunya, lalu periksa saat tindakan disimpan. **Perlu keputusan:** ditolak, atau diingatkan | Saat akreditasi, surveior meminta bukti bahwa pemasang akses vena sentral memang berwenang |
| MG-12 | T | Tanggal SIP hanya ditampilkan. Dokter dengan SIP yang sudah lewat tetap bisa dijadwalkan, menjadi DPJP, dan menandatangani | Pelayanan oleh dokter yang izin praktiknya sudah habis tidak terdeteksi, dan klaimnya bisa dipersoalkan | Beranda sekarang menampilkan SIP yang lewat dan yang habis dalam 90 hari. **Perlu keputusan:** peringatan saat menjadwalkan, atau ditahan | SIP dokter anak habis 20 Desember, sedangkan jadwal praktiknya masih dibuka di anjungan sampai Januari |
| MG-13 | T | Batas jumlah per kunjungan, tanda obat terbatas, dan tanda rantai dingin di Katalog Obat hanya tersimpan. Resep, telaah, dan penyerahan tidak membacanya | Aturan yang diisi Farmasi tidak pernah berlaku | Peringatkan saat resep ditulis dan ditelaah. Tanda rantai dingin tampil di penyiapan dan di etiket | Batas parasetamol diisi 30 tablet, tetapi resep 100 tablet lewat tanpa peringatan |
| MG-26 | T | Form resep dan BMHP menawarkan semua barang yang disiapkan di lokasi mana pun, termasuk yang hanya ada di gudang atau di depo yang sudah nonaktif. Saat resep dikirim, server hanya memeriksa bahwa deponya aktif ([depoOrder](../src/lib/services/order/depoOrder.ts)), bukan apakah obatnya disiapkan di sana. Beranda juga menghitung obat yang hanya ada di gudang sebagai tersedia | Resep masuk ke depo yang tidak menyiapkan obat itu, dan baru ketahuan saat akan disiapkan | Saring menurut depo tujuan di form, periksa lagi di server, dan hitung hanya depo di Beranda. **Perlu keputusan:** ditolak, atau tampil dengan tanda tidak disiapkan di depo ini | Morfin hanya disiapkan di gudang. Dokter IGD menulisnya ke Depo IGD, lalu perawat menunggu sampai Farmasi menelepon bahwa obatnya tidak ada |
| MG-27 | S | Obat atau BMHP bisa dilepas dari depo walaupun stoknya di depo itu masih ada, tanpa peringatan | Bila itu lokasi terakhirnya, obatnya hilang dari form resep, sedangkan stoknya tetap di rak sampai kedaluwarsa | Tampilkan sisa stok saat melepas dan minta konfirmasi bila masih ada | Satu kelompok obat dilepas dari depo karena salah klik. Seftriakson 200 vial masih di rak, tetapi dokter tidak menemukannya saat menulis resep |
| MG-16 | T | Rujukan keluar mengambil kode faskes dari pengaturan BPJS di server, bukan dari Profil RS. Bila pengaturan itu kosong, dipakai kode contoh `0301R001` ([rujukanEksternalService](../src/lib/services/rujukanEksternal/rujukanEksternalService.ts)) | Surat rujukan terbit dengan kode faskes lain, tanpa peringatan | Pakai satu sumber kode faskes, dan tolak penerbitan sampai kodenya diisi | Pemasangan baru yang pengaturan BPJS-nya belum diisi menerbitkan rujukan dengan kode faskes contoh, walaupun Profil RS-nya sudah benar |
| MG-22 | T | Menonaktifkan atau menghapus pegawai tidak menyentuh profil dokternya. Jadwal, anjungan, dan layar antrean hanya melihat status praktik dokter | Dokter yang sudah keluar tetap ditawarkan ke pasien di anjungan. Beranda sudah tidak menghitungnya sebagai dokter aktif | Hentikan status praktik dan jadwalnya dalam transaksi yang sama saat pegawai dinonaktifkan, seperti akunnya | Dokter mata pindah rumah sakit dan data pegawainya dinonaktifkan. Senin depan pasien masih bisa mengambil nomor untuk dokter itu |
| MG-19 | T | Skor ICU (SOFA dan APACHE) dan bundle HAI di Rawat Inap belum dikirim ke server | Isiannya hilang saat halaman dimuat ulang | Simpan sebagai catatan klinis seperti penilaian lain | Perawat ICU mengisi SOFA pagi hari. Siangnya dokter membuka rekam medis, dan skornya sudah tidak ada |

## Halaman yang belum menyimpan ke server

Isian di halaman ini hilang saat dimuat ulang. Di Beranda, menunya tampil tanpa jumlah.

| Kode | Tingkat | Halaman | Akibat | Solusi | Contoh nyata |
|---|:---:|---|---|---|---|
| MG-05 | S | Penjamin & Kontrak | Kontrak asuransi, diskon, dan masa berlakunya tidak dipakai kasir | Simpan ke database, lalu pakai kodenya di tarif dan tagihan | Kontrak asuransi berakhir Juni, tetapi pasiennya tetap didaftarkan dengan penjamin itu |
| MG-06 | S | Discharge Klasifikasi, Operasional Klinis, dan Workflow Edukasi | Discharge Planning, diet, dan edukasi di rekam medis sudah punya daftar sendiri di kode, jadi perubahan di halaman ini tidak berpengaruh | **Perlu keputusan:** hapus bagian yang sudah tergantikan, termasuk diet, lalu simpan sisanya ke database | Petugas menambah topik edukasi di Master, tetapi topiknya tidak muncul di rekam medis |
| MG-07 | S | Template Form | Tidak ada layar yang membacanya | **Perlu keputusan:** formulir mana yang benar-benar perlu diubah rumah sakit sendiri | Komite medik mengubah formulir asesmen, tetapi formulir di layar dokter tetap sama |
| MG-08 | R | Skala Umum | Skala klinis yang dipakai sudah ada di Skala Risiko dan Skala Penyakit | **Perlu keputusan:** hapus halamannya, atau pindahkan isinya ke Skala Risiko | Petugas mengubah skala di sini dan mengira tab Penilaian ikut berubah |
| MG-09 | R | Faskes Rujukan (PPK) | Rujukan keluar sudah memakai daftar faskes dari V-Claim | **Perlu keputusan:** hapus halamannya, atau pakai untuk rujukan pasien umum | Alamat rumah sakit tujuan diperbarui di sini, tetapi surat rujukannya tidak berubah |
| MG-10 | S | Mapping Penjamin × Ruangan | Isinya sama dengan pemetaan kelas di Aplicares, yang juga belum tersimpan | Satukan menjadi satu pemetaan kelas BPJS yang tersimpan di server | Kelas ruangan dipetakan di dua tempat dengan hasil berbeda, lalu ketersediaan tempat tidur yang dikirim salah |

## Keamanan dan perapian

| Kode | Tingkat | Celah | Akibat | Solusi | Contoh nyata |
|---|:---:|---|---|---|---|
| MG-17 | S | Dua belas halaman tidak memakai `requireNavMenu`: discharge, icd, jejak-akses, operasional, penjamin, ppk, profil-rs, skala-umum, tarif, template-form, triase-igd, dan workflow-edukasi | Datanya tetap aman karena API memeriksa izin. Kerangka halamannya terbuka lewat alamat langsung, lalu tampil galat | Tambahkan `requireNavMenu` di tiap `page.tsx` | Apoteker mengetik alamat Jejak Akses dan melihat halaman kosong berisi galat, bukan pesan tidak punya akses |
| MG-18 | T | Tarif, katalog, ruangan, jadwal, dan pemetaan hanya menyimpan waktu perubahan terakhir, tanpa nama pengubah dan nilai lamanya. Hanya Profil RS yang mencatat pengubahnya. Tarif, jadwal, dan pemetaan yang dihapus hilang tanpa bekas | Beranda bisa menunjukkan apa yang terakhir berubah dan kapan, tetapi tidak siapa, dari nilai berapa, dan perubahan sebelum itu | Tabel riwayat master yang hanya bisa ditambah, ditulis dalam transaksi yang sama seperti `auth.riwayat_akun`. Mulai dari tarif dan harga obat | Tarif tindakan turun dari Rp 500.000 menjadi Rp 50.000. Tidak ada yang tahu siapa yang mengubah dan berapa tarif sebelumnya |
| MG-14 | R | Spesialis bawaan dan unit bawaan tindakan tidak dibaca modul lain. Dari semua Status Enum, hanya hubungan keluarga yang dipakai, yaitu di Informed Consent | Petugas mengisi data yang tidak berpengaruh | Pakai di pilihan yang bersangkutan, atau hapus isiannya | Petugas menambah moda transportasi di Status Enum, tetapi pilihan di lembar transfer pasien tidak bertambah |
| MG-15 | S | Pencarian KFA di Katalog Obat memakai daftar contoh | Obat yang tidak ada di daftar itu tidak bisa dipetakan. Kini 17 dari 29 obat berkode KFA | Sambungkan ke layanan KFA SATUSEHAT lewat server | Obat baru tidak ditemukan saat dicari, sehingga resepnya tidak pernah terkirim ke SATUSEHAT |
| MG-24 | S | Ubah massal di Tarif Matrix mengirim satu permintaan untuk tiap sel, semuanya bersamaan. Ketersediaan Farmasi sudah memakai satu permintaan (2026-12-29) | Server menerima ratusan permintaan sekaligus. Bila sebagian gagal, sebagian sel tersimpan dan sebagian tidak | Satu permintaan dalam satu transaksi seperti `PATCH /master/layanan-unit` | Tarif naik 10% untuk 300 tindakan. Jaringan terputus di tengah, dan hanya 180 tindakan yang memakai tarif baru |
| MG-25 | R | Di Mapping Hub, hanya Layanan Unit dan Ketersediaan Farmasi yang memeriksa izin ubah sebelum menampilkan tombolnya. Sub-tab lain menampilkan tombol yang sama untuk semua yang bisa membuka halamannya | Datanya aman karena server menolak, tetapi petugas baru tahu sesudah menekan | Pakai `useCan` di tiap sub-tab, dan tampilkan keterangan hanya lihat | Petugas dengan izin lihat saja mengubah tarif, lalu angkanya kembali seperti semula dengan pesan galat |
| MG-29 | S | Pilihan alamat bertingkat ([WilayahCascade](../src/components/shared/inputs/WilayahCascade.tsx), dipakai Pasien Baru dan Profil RS) tidak menampilkan apa pun saat daftarnya gagal dimuat. Alamat tersimpan yang kode desanya sudah tidak ada di data terbaru juga tidak ditandai, desanya hanya tampil kosong | Petugas mengira kabupaten itu tidak punya kecamatan, lalu menyimpan alamat tanpa kecamatan dan desa. Pendaftaran pasien itu ke SATUSEHAT tertahan karena kode wilayahnya kurang | Pakai pencarian wilayah yang baru (`GET /wilayah/cari`): cukup ketik nama desanya, tingkat di atasnya terisi sendiri. Tampilkan galat dengan tombol Coba lagi, dan tandai kode yang sudah tidak ada | Jaringan putus sesaat ketika kota dipilih. Pilihan kecamatan kosong, dan alamat pasien tersimpan sampai kota saja |
| MG-30 | R | Data wilayah diunduh skrip [seed-wilayah](../prisma/scripts/seed-wilayah.mts) dari cabang terbaru di GitHub, dan versinya tidak disimpan di database. Dasar hukum di halaman Wilayah ditulis di kode | Dua pemasangan bisa memakai data yang berbeda tanpa ketahuan, dan keterangan di halaman tidak ikut berubah saat datanya diperbarui. Pada 2026-12-29 isinya masih sama persis dengan sumbernya (91.599 baris) | Kunci unduhan ke satu versi, simpan versi dan tanggalnya di database, lalu tampilkan di halaman | Kemendagri menerbitkan keputusan baru sesudah pemekaran. Server utama diperbarui, server cadangan tidak, dan tidak ada yang tahu datanya berbeda |

## Data yang perlu dilengkapi rumah sakit

Ini bukan kesalahan program. Beranda Master menghitungnya langsung dari database, lengkap dengan akibatnya dan tautan ke halaman pengisiannya. Keadaan database lokal pada 2026-12-27:

| Data | Terisi | Akibat bila kosong |
|---|---:|---|
| LOINC tes lab, parameter lab, dan radiologi | 0 dari 38 · 0 dari 88 · 0 dari 24 | Permintaan dan hasilnya tidak terkirim ke SATUSEHAT |
| STR dan SIP dokter | 0 dari 7 | Izin praktik tidak bisa dipantau |
| Kode DPJP BPJS | 1 dari 6 | SEP terbit tanpa kode DPJP |
| Jadwal dokter per poliklinik | 2 dari 6 | Dokternya tidak muncul di anjungan |
| Kode KFA obat | 17 dari 29 | Resepnya tidak terkirim ke SATUSEHAT |
| Acuan dosis ginjal obat | 0 dari 29 | Telaah tidak bisa membandingkan dosis dengan fungsi ginjal. Belum dihitung di Beranda, lihat TK-G132 di [PRD-TAB-KERJA](PRD-TAB-KERJA.md#sisa-celah) |

STR berlaku seumur hidup sejak [UU 17/2023](https://www.kemkes.go.id/id/str-dokter-seumur-hidup-syarat-pemenuhan-kompetensi-tetap-berlaku), jadi yang diperiksa hanya nomornya. SIP berlaku 5 tahun, jadi masa berlakunya ikut diperiksa.

## Yang sudah ditutup

| Kode | Celah | Cara kerja sekarang |
|---|---|---|
| MG-01 | Ada dua penyebab. Rawat Inap dan Revisi SPRI meminta 200 dokter, sedangkan server menerima paling banyak 50, dan galatnya disembunyikan. Selain itu, peran Registrasi tidak boleh membaca master Dokter. Revisi SPRI juga mengirim id profil dokter sebagai id pegawai tanpa diperiksa server, dan poli dokter lama ikut terbawa | Server mengirim nama DPJP bersama daftar pasien (`dpjpNama`), jadi landing IGD, Rawat Jalan, dan Rawat Inap tidak memuat daftar dokter lagi. [Revisi SPRI](../src/components/registration/admisi/RevisiSpriDialog.tsx) memakai daftar dokter untuk loket, menampilkan galat dan Coba lagi, dan menjaga isian petugas saat datanya diubah petugas lain. Server memeriksa dokternya, lalu menurunkan nama, spesialistik, dan poli sendiri ([dpjpSpri](../src/lib/services/spri/dpjpSpri.ts)). Versi diperiksa sebelum BPJS dipanggil. SPRI yang terlanjur menyimpan id salah diberi peringatan saat direvisi (database lokal: tidak ada) |
| MG-20 | Semua angka, cakupan mapping, dan aktivitas di Beranda Master adalah contoh yang ditulis di kode | `GET /master/beranda` menghitung dari database menurut izin akun ([berandaMasterService](../src/lib/services/master/beranda/berandaMasterService.ts)). Aturan kelengkapan ada di [kesiapan.ts](../src/lib/master/beranda/kesiapan.ts), dan tarif diperiksa dengan aturan yang sama seperti tagihan |
| MG-21 | Deret saringan di kepala kartu melebar keluar layar pada lebar 390 px. Kepala kartu yang sama dipakai di Antrean, BPJS, Billing, E-Klaim, Farmasi, dan Inventory | [KepalaKartu](../src/components/bpjs/shared/daftarUi.tsx) membatasi lebarnya, dan deretnya bergulir di dalam kartu |
| MG-23 | Matriks Layanan Unit melebarkan seluruh halaman. Selain itu: pilih semua mengirim satu permintaan per sel, lab dan radiologi bisa dicentang di ruangan yang tidak berpengaruh, depo tampil sebagai kolom, tautan sesudah 1.000 pertama tidak dimuat, dan tombolnya tampil untuk akun yang hanya boleh melihat | Hanya matriksnya yang bergulir, di dalam kartunya. Satu permintaan per perubahan dalam satu transaksi, aturan ruangan yang sama di layar dan server, dan Urungkan hanya membalik yang benar-benar berubah ([matriksService](../src/lib/services/master/matriks/matriksService.ts), dipakai juga Ketersediaan Farmasi). Kepala SDM Assignment dan RBAC yang melebar di ponsel ikut diperbaiki |
| MG-28 | Pencarian di halaman Wilayah mengambil 40 baris pertama menurut kode, jadi 16 dari 514 kota dan kabupaten tidak pernah muncul bila dicari dengan namanya, misalnya Kota Padang (urutan ke-194). Selain itu: jawaban lama bisa menimpa yang baru, gagal muat ditulis "Tidak ada data", dan pilihan hilang saat halaman dimuat ulang | Hasil dibagi per tingkat dan diurutkan menurut kecocokan nama, lengkap dengan jalur wilayahnya dan jumlah yang ditemukan ([wilayahDal](../src/lib/dal/master/wilayahDal.ts)). Kode bisa dicari dengan atau tanpa titik. Wilayah dan pencarian tersimpan di alamat halaman |
