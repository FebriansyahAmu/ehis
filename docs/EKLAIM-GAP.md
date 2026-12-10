# E-Klaim — Register Gap EHIS

> **Status:** analisis 2026-12-03, belum ada kode. Daftar hal yang belum dipenuhi EHIS untuk integrasi
> E-Klaim 5.10.x, plus koreksi asumsi lama di modul `/ehis-eklaim`.
> Kebutuhan: [PRD-EKLAIM-INTEGRASI.md](PRD-EKLAIM-INTEGRASI.md) (`EKL-FR-*`) · kontrak:
> [EKLAIM-WS-CONTRACTS.md](EKLAIM-WS-CONTRACTS.md) (`C-*`) · aturan: [EKLAIM-WS-RULES.md](EKLAIM-WS-RULES.md).
> Catat gap baru di sini dengan ID berikutnya; tandai ✅ + tanggal saat tertutup.

---

## 1. Ringkasan

| Kelompok | Jumlah | P0 |
|---|---|---|
| Konektor & infrastruktur | 5 | 5 |
| Model data klaim & koding | 6 | 6 |
| Data sumber (klinis/billing/master) | 13 | 8 |
| Kepatuhan & berkas | 4 | 3 |
| Monitoring, operasional & lingkup | 4 | 1 |
| Dokumen | 1 | 1 |
| **Total** | **33** | **24** |

Gap P0 terbesar: konektor belum ada (EG-01), kontrak mock yang salah arah (EG-02), klaim belum punya tabel
(EG-03), lapisan koding klaim (EG-05/06), pemetaan tarif 18 kategori (EG-08), episode IGD→RI (EG-12), dan
gerbang SEB yang bergantung pada epik E1/E2/E3 (EG-20/21).

---

## 2. Register

Prioritas mengikuti PRD: **P0** wajib untuk klaim bulan layanan Juni 2027 · **P1** menyusul cepat · **P2** nanti.

### 2.1 Konektor & infrastruktur

| ID | Kondisi sekarang | Yang dibutuhkan | Prio | FR | Kontrak |
|---|---|---|---|---|---|
| EG-01 | Tidak ada konektor E-Klaim. `src/lib/eklaim/*Adapter.ts` hanya fungsi tiruan di sisi klien dengan latensi & galat acak | Konektor server-only (enkripsi AES-256-CBC + HMAC 10 byte, amplop, dekripsi, parse Zod), antrean, retry transport, circuit breaker, kunci per `noSep` | P0 | A1, A5, A6 | C-T1–T4 |
| EG-19 | `master.RsProfil` punya `kode`, `kelas` (A–D), `tipe`; **tidak ada** kode tarif INA-CBG (`AP`…`RSAB`), kode RS Kemenkes, tarif poli eksekutif | Kolom `kodeTarifInacbg`, `kodeRsKemenkes`; sumber `tarif_poli_eks`; konfigurasi konektor (URL, kunci terenkripsi, rotasi). **Teruji dev 2026-12-04: kode tarif WAJIB dari EHIS** — `set_claim_data` tanpa `kode_tarif` menyimpan `""` (layar E-Klaim tetap menampilkan tarif kelas RS, mis. "TARIF RS KELAS D PEMERINTAH") lalu grouper menolak `E2014`; tidak ada kode bawaan instalasi. Sementara: env `EKLAIM_KODE_TARIF` (grouping kini ditahan EHIS bila kosong). **🟡 2026-12-06 (`feat/eklaim-konfigurasi`):** halaman Konfigurasi E-Klaim ✅ — kode tarif (12 kode dikenal; hanya `DP` teruji dev, sisanya [verifikasi]) dibanding Profil RS, URL + kunci tulis-saja + uji koneksi, bulan wajib RME; ganti kode tarif → klaim yang datanya sudah dikirim ditandai basi; Klaim Board memberi banner bila kode tarif kosong / koneksi belum siap. Kode tarif disimpan di konfigurasi E-Klaim (bukan kolom Profil RS — Profil RS hanya sumber saran). Sisa: `kodeRsKemenkes`, `tarif_poli_eks`, riwayat perubahan konfigurasi (kini hanya pengubah terakhir) | P0 | A3, B4 | C-T7, C-S08 |
| EG-29 | Tidak ada lingkungan uji E-Klaim. **🟡 2026-12-04: E-Klaim uji terpasang di laptop pengembang** (`http://localhost/E-Klaim/ws.php`, mode `dev`); uji koneksi `search_diagnosis` berhasil (kunci & amplop cocok dengan kontrak). **Uji kontrak langkah 1 ✅ (2026-12-04)** — `npm run eklaim:uji-kontrak` ([C-T8](EKLAIM-WS-CONTRACTS.md#c-t8--uji-kontrak-terhadap-instance-dev)): dev 13/17, mock 17/17; 4 sisa = `E2006` NIK koder belum terdaftar di E-Klaim dev. Kontrak yang meleset (metadata `nomor_sep` koding iDRG, bentuk koding/`get_claim_data`, duplikat E2007) sudah diperbaiki; klaim kini bertanda `mode` agar klaim tiruan tidak dikirim ke instance nyata. **Fase G grouping iDRG (langkah 2, 2026-12-04):** mock 25/25; dev berhenti di grouper stage 1 `E2014` "Kode tarif invalid" — klaim uji tak pernah tersimpan lengkap (E2006), `kode_tarif` kosong, dan kode tarif RS di konfigurasi E-Klaim EHIS juga belum diisi. **Fase H INA-CBG (langkah 3, 2026-12-04):** mock 40/40; dev belum jalan karena menunggu fase G. Sisa: daftarkan NIK koder di E-Klaim dev (Setup → Pengguna) + isi kode tarif RS (Konfigurasi E-Klaim), lalu ulang uji penuh untuk memastikan bentuk `response_idrg`/stage 2/final/reedit (C-M09–C-M12) dan fase H — letak `nomor_sep` method INA-CBG, `response_inacbg`, special CMG, final/reedit INA-CBG (C-M13–C-M19); SEP nyata uji untuk langkah 4 (kirim). **✅ 2026-12-05 uji penuh dev 40/40** (kode tarif `DP`, NIK koder terdaftar; tiruan 40/40) — bentuk `response_idrg`/`response_inacbg` (+`sub_acute`/`chronic`), `nomor_sep` INA-CBG di data+metadata, final INA-CBG `X…` DITERIMA dev (EHIS yang menolak), re-edit iDRG mempertahankan koding INA-CBG (Tarik kini menahan IdrgFinal) ([C-T8](EKLAIM-WS-CONTRACTS.md#c-t8--uji-kontrak-terhadap-instance-dev)). Sisa: top-up iDRG & special CMG stage 2 + CBG valid di dev (klaim uji RJ sintetis → `X-0-99-X`) — uji lewat klaim nyata di web. **Fase I final klaim (langkah 4, 2026-12-05)** ditambahkan: `claim_final` → `klaim_status_cd` → `reedit_claim` (tanpa kirim). **Fase I3 cetak klaim (2026-12-05)** ditambahkan: `claim_print` selagi final (isi PDF); dev: klaim uji tetap `X…` → `claim_final` ditolak `E2016` (bukan E2063) dan `claim_print` belum final → `E2018` — isi PDF klaim final belum teruji dev. **Fase J SITB (2026-12-05)** ditambahkan: `sitb_validate` (nomor fiktif = cek nama field & amplop galat; `--sitb <nomor>` untuk nomor uji asli) → `sitb_invalidate`. Catatan: skrip uji kontrak di `main` sempat tidak bisa di-parse (string fase I terpotong baris baru) — diperbaiki di branch ini | Instance E-Klaim uji (laptop atau VM) + kunci + NIK koder uji + SEP uji; mode `dev` | P0 | A2 | EKL-R7 |
| EG-32 | Audit klaim hanya mock (`AUDIT_*` di klaim mock); cetak/berkas klaim tidak tercatat di log akses rekam medis | `eklaim.audit_log` per panggilan (hash, tanpa isi); detail/cetak/berkas klaim dicatat di `auth.akses_rekam_medis`. **🟡 2026-12-05:** `eklaim.audit_log` per panggilan ✅ (backend Board); detail klaim (domain `eklaim-klaim`) ✅; **cetak klaim (domain `eklaim-cetak`, `feat/eklaim-cetak-klaim`) ✅**. **✅ 2026-12-08 (`feat/eklaim-catatan-berkas`):** buka/unduh isi berkas klaim (C-A26) dicatat domain `eklaim-berkas`; tarik PDF klaim E-Klaim lewat `claim_print` teraudit | P0 | A4, E5, J2 | C-S07 |
| EG-33 | **Antrean kirim belum ada (dicatat 2026-12-07).** Kirim individual (C-A13, `kirimKlaim` di `klaimSinkronService`) memanggil `send_claim_individual` langsung di dalam permintaan HTTP pengguna. Gagal transport/`E2029` (E-Klaim gagal tersambung ke pusat data) hanya diberi label `kirimStatus = "antre"`; tidak ada proses yang mengambil dan mengulanginya, jadi klaim diam di status itu sampai koder menekan Kirim lagi. Jawaban sukses sebagian (pusat data Kemenkes atau BPJS belum terkirim) juga hanya ditandai `antre`. Kirim kolektif `send_claim` (C-M22/C-A14) belum ada. Bentuk `kemkes_dc_status`/`bpjs_dc_status` di jawaban kirim dan `*_dc_status_cd` di `get_claim_data` belum teruji dev (klaim uji sintetis tidak bisa final). Tidak ada tampilan klaim yang tertahan (EKL-NFR-2) | Antrean kirim persisten di DB, satu entri aktif per klaim (idempoten per SEP), diproses worker di luar permintaan pengguna (pola outbox `fhir.sync_log` + runner `instrumentation.ts`). Status entri: menunggu → diproses → berhasil / sebagian / gagal / ditahan. `E2029` dan timeout diulang dengan jeda bertambah sampai batas, lalu ditahan dan tampil untuk ditindaklanjuti; galat bisnis tidak diulang (EKL-R10). Sebelum mengulang sesudah jawaban hilang (timeout), baca dulu status kirim lewat `get_claim_data` agar tidak terjadi kirim ganda. Circuit breaker menahan seluruh antrean saat konektor turun atau kunci tidak cocok. Kirim kolektif (C-A14) memakai antrean yang sama per bulan layanan × jenis rawat. Tampilan: jumlah per status di Periode/Pengajuan + daftar tertahan beserta galat terakhir. **Q-E6 dijawab 2026-12-07:** kolektif bulanan = pola utama, kirim individual harian tetap tersedia; keduanya lewat antrean ini **✅ 2026-12-08 (`feat/eklaim-antrean-kirim`):** tabel `eklaim.kirim_antrean` (C-S11, unik parsial satu entri aktif per klaim) + `antreanKirimService` + runner `instrumentation.ts` (bawaan 60 dtk) + konsol C-A25 + kartu Antrean kirim di Klaim JKN. Kolektif (C-A14) = entri per SEP lewat `send_claim_individual`, bukan `send_claim` per rentang (alasan di kontrak). Sisa: bentuk status pusat data di jawaban kirim/`get_claim_data` **[verifikasi dev]**; kunci SEP & penanda tick masih in-process (multi-instance → advisory lock); jumlah antrean belum tampil di kartu Periode | P0 | E3, E4, NFR-2 | C-M22, C-M23, C-A13, C-A14 |

### 2.2 Model data klaim & koding

| ID | Kondisi sekarang | Yang dibutuhkan | Prio | FR | Kontrak |
|---|---|---|---|---|---|
| EG-02 | Kontrak mock tidak sesuai WS nyata: `iDRGGrouperAdapter` mengasumsikan REST ber-token Bearer dan tarif per tingkat kompetensi (dasar/menengah/utama/komprehensif); `inaCbgLegacyAdapter` dianggap jalur legacy berbasis file; `groupingResolver` memilih **salah satu** lewat `eraGrouper`; `vClaimAdapter` dianggap jalur kirim klaim; `ClaimStatus` 13 status mencampur tahap teknis dan hasil verifikasi; istilah "Banding" | Ganti dengan konektor nyata; klaim menyimpan hasil iDRG **dan** INA-CBG bersamaan; dua dimensi status (tahap + status BPJS); istilah BPJS "Pending/Dispute/Tidak layak" | P0 | D4, G3, I3 | C-M09–C-M19, C-SM |
| EG-03 | `ClaimRecord` hanya di store klien (`claimsMock.ts`, `claimStore`); tidak ada tabel | Schema Postgres `eklaim` (klaim, episode, koding, grouping_run, snapshot data, status BPJS, audit, konfigurasi, berkas) | P0 | B3 | C-S01–C-S09 |
| EG-04 | `master.IcdCode` hanya `ICD_10`/`ICD_9` + `csVersion` (unduhan SATUSEHAT, edisi WHO); tidak ada edisi IM, tidak ada penanda berlaku di INA-CBG | Pencarian kode iDRG/INA-CBG lewat method E-Klaim (cache 24 jam) sebagai sumber pemilih koding; tabel IM lokal hanya bila RS berhak (Q-E12). Master ICD klinis tetap WHO untuk SATUSEHAT | P0 | C1, C4 | C-M28–C-M31, C-A19 |
| EG-05 | Koding klaim menyatu dengan diagnosa klinis (`medicalrecord.Diagnosa`, `DiagnosaProsedur`) | Lapisan `eklaim.koding` milik koder, bertaut ke baris klinis asal; diagnosa klinis tidak diubah koder | P0 | C1 | C-D07, C-S03 |
| EG-06 | `DiagnosaProsedur` **unik per kode per kunjungan** (partial unique index) dan tanpa jumlah → tidak bisa menyatakan `88.38+2` atau `86.22+2#86.22` | Baris koding klaim dengan `jumlah` dan `grupSetting`, kode boleh berulang | P0 | C2 | C-T5 |
| EG-07 | Tidak ada peran Koder/Verifikator internal/Tim klaim; modul E-Klaim digerbangi `billing.klaim`; NIK koder belum dipastikan terdaftar di E-Klaim | Resource `eklaim.{view,koding,grouping,final,kirim,monitor,konfigurasi}` + seed peran; NIK koder dari `Pegawai.nikEnc` (server) dan dicek terdaftar (`E2006`) | P0 | C6, J1 | C-A*, C-D02 |

### 2.3 Data sumber (klinis, billing, master)

| ID | Kondisi sekarang | Yang dibutuhkan | Prio | FR | Kontrak |
|---|---|---|---|---|---|
| EG-08 | **PRIORITAS BERIKUTNYA (keputusan 2026-12-08)** — editor peta `tarif_rs` (sisa EG-08) dikerjakan sesudah catatan & berkas klaim. Billing punya 8 kategori (Akomodasi, Administrasi, Tindakan, Lab, Rad, Obat & BMHP, Jasa Dokter, Lain-lain); E-Klaim butuh 18. Tidak ada sumber: jasa dokter (G-3 billing), pelayanan darah, rehabilitasi, sewa alat; tidak ada penanda obat kronis/kemoterapi; alkes vs BMHP belum dibedakan | Tabel pemetaan kategori/katalog → kunci `tarif_rs` (dapat ditimpa per item); `master.Obat.programKlaim`; `master.Bmhp.kategoriKlaim`; validasi Σ = total bruto | P0 | B5 | C-D03 |
| EG-09 | SEP menyimpan `naikKelas`, `klsRawatNaik`, `pembiayaan`, `cob`; EHIS belum menghitung **hari per kelas** saat naik kelas; tidak ada master kode COB E-Klaim; persen tambahan VIP tidak dikonfigurasi | Hitung LOS per kelas dari `BedAllocation`/`Mutasi`; master COB; konfigurasi `add_payment_pct`; cegah naik kelas dari hak kelas 3 sejak SEP. **🟡 2026-12-07 (`fix/eklaim-segmen-rawat`):** `upgrade_class_los` = hari di kamar kelas di atas hak dari segmen rawat (EG-10); riwayat tanpa kamar di atas hak → cadangan seluruh LOS + catatan EG-09 di isian. Sisa: master COB, `add_payment_pct`, cegah naik dari kelas 3 | P0 | B6 | C-D06 |
| EG-10 | Hari ICU bisa diturunkan dari alokasi bed kelas ICU tetapi belum ada fungsi; **tidak ada** catatan ventilator (jam pakai, mulai, selesai). **Temuan 2026-12-07:** `isianKlaim` menilai ICU dari `kunjungan.kelas`, padahal mutasi menimpa kolom itu dengan kelas ruangan tujuan (`mutasiService`). ICU → bangsal → pulang terkirim `icu_los` 0; bangsal → ICU → meninggal terkirim seluruh LOS. Billing punya cacat yang sama: akomodasi RI satu tarif (`kelasHak ?? kelas`) untuk semua hari (`billingProjectionService`), dan `tarif_rs` rawat intensif ikut kelas kunjungan (`tarifRs`). Memperbaiki isian klaim saja membuat hari ICU klaim ≠ tagihan | Satu fungsi bersama **segmen rawat** per kunjungan/episode: kelas awal + mutasi Selesai (`selesaiAt`, `keKelas`), `BedAllocation` sebagai pembanding. Dipakai akomodasi billing, `icu_los`, `upgrade_class_los` (EG-09), dan pembagian `tarif_rs` intensif vs kamar; masuk hash isian (koreksi mutasi → klaim basi). Aturan hari mengikuti sensus tengah malam (pindahan dihitung di ruang tujuan, hari pulang tidak dihitung, total = LOS ≥ 1); segmen ICU tanpa tengah malam tetap 1 hari (Q-E14). HCU bawaan tidak dihitung ICU, bisa diubah per ruangan (Q-E14). **✅ ICU 2026-12-07 (`fix/eklaim-segmen-rawat`):** [segmenRawat.ts](../src/lib/services/segmenRawat.ts) (murni + uji) — kelas awal dari `dariKelas` mutasi pertama, batas = `selesaiAt` mutasi, sensus 24.00 jam RS, ICU/HCU tanpa malam = 1 hari dipinjam dari hari non-intensif terdekat; dipakai `billingProjectionService` (akomodasi per hari: bangsal `kelasHak ?? kelas`, ICU/HCU/Isolasi menurut kelas ruangannya), `isianKlaim` (`icu_los`, `icu_indikator`, `upgrade_class_los`, catatan hari HCU/ICU-minimum) dan `tarifRs` (kategori akomodasi per tanggal). Kebijakan HCU = **satu sakelar RS di Konfigurasi E-Klaim** (`eklaim.konfigurasi.hcu_dihitung_icu`, bawaan false, migrasi `20261207120000`; bukan per ruangan — kebijakan klaim yang disepakati verifikator, unit gabungan dicatat bertipe ICU di master ruangan); ganti kebijakan → hanya klaim terkirim yang pernah di HCU ditandai basi; baris peta `kelas_akomodasi|HCU` dibuang. `BedAllocation` tidak dipakai sebagai pembanding (mutasi sudah menyimpan snapshot kelas). Batas: waktu pindah = saat perawat menekan konfirmasi pindah (bukan jam isian). **✅ Ventilator 2026-12-07 (`feat/eklaim-log-ventilator`):** domain `medicalrecord.ventilasi` (migrasi `20261207140000`; mulai → selesai sekali → koreksi ber-versi/hapus lunak, keduanya beralasan; satu episode berjalan per kunjungan = partial unique; gate `clinical.keperawatan`) + tab **Ventilator** bersama IGD & RI; [ventilasi.ts](../src/lib/services/ventilasi.ts) (murni + uji): hanya **invasif** dihitung, dipotong ke [masuk, pulang] episode, episode tumpang-tindih digabung, jam = menit ÷ 60 ke bawah (min. 1). `set_claim_data` RI kini mengirim `ventilator{use_ind,start_dttm,stop_dttm}` (manual WS 2022; satu rentang = mulai pertama–selesai terakhir) + `ventilator_hour` = total jam; tanpa ventilasi `use_ind` 0 / jam 0 (tetap dikirim agar nilai lama terhapus, tetapi dikeluarkan dari hash → klaim lama tidak basi). Kesiapan **`ventilator`**: catatan masih berjalan = kurang (blokir final); pra-cek 96.70/96.71/96.72 vs jam terpanjang berturut-turut = peringatan (koding klaim iDRG → INA-CBG → prosedur klinis). [verifikasi dev] perilaku `use_ind` 0 tanpa rentang & apakah E-Klaim menghitung ulang jam dari rentang | P0 (ICU) · P1 (ventilator) | B6, B7 | C-D02 |
| EG-11 | `caraMasuk`, `asalMasuk`, `caraDatang` teks bebas | Enum kanonik `caraMasukKlaim` (kode E-Klaim) diisi saat pendaftaran, bisa dikoreksi koder | P0 | B4 | C-D04 |
| EG-12 | 1 invoice per kunjungan; IGD yang lanjut rawat inap = 2 kunjungan & 2 invoice; tidak ada konsep episode klaim | Episode klaim = 1 SEP: kunjungan IGD asal (via SPRI) + RI; gabung tanggal masuk, tarif, koding (konfirmasi Q-E2) | P0 | B2 | C-D08, C-S02 |
| EG-13 | `Pasien.tanggalLahir` nullable; tidak ada blokir klaim bila kosong | Gerbang dasar: tanggal lahir & kelamin wajib sebelum `new_claim`. **✅ 2026-12-08 (`feat/eklaim-catatan-berkas`):** gerbang tanggal lahir sudah ada di syarat `identitas_pasien` (`buatKlaim` menolak bila kurang); kelamin = enum wajib `L/P` di skema pasien. Ditambah uji kewajaran [`masalahIdentitas`](../src/lib/services/eklaim/kesiapan.ts): tanggal lahir sesudah tanggal masuk (kalender RS) atau umur > 125 tahun saat masuk → syarat kurang dengan pesan yang menyebut masalahnya | P0 | B4, F2 | C-D01 |
| EG-14 | `PenilaianPediatrik.beratLahir` String bebas | Berat lahir gram (Int) tervalidasi untuk klaim neonatus | P1 | B7 | C-D02 |
| EG-15 | Tidak ada catatan persalinan terstruktur (cara lahir, letak janin, kondisi, alat bantu, SHK) dan skor APGAR; `AsesmenObstetri` = riwayat | Form persalinan & APGAR (VK/RI) sesuai struktur `persalinan`/`apgar` | P1 | B7 | C-D02 |
| EG-16 | Tidak ada isian No. Register SITB; `AsesmenTuberkulosis` tidak terkait klaim | Isian No. Register SITB + `sitb_validate`/`sitb_invalidate`; gerbang final untuk A15–A19. **✅ 2026-12-05 (`feat/eklaim-sitb`)**: kartu Register SITB + C-A20, kode TB dari koding klaim atau diagnosa klinis. Sisa: nama field `nomor_register_sitb` & letak status SITB di `get_claim_data` belum teruji dev (fase J); `AsesmenTuberkulosis` belum menyimpan No. Register SITB (prefill menyusul) | P0 | C5, F2 | C-M33, C-M34 |
| EG-17 | Tidak ada modul hemodialisis, transfusi/bank darah; alteplase hanya sebagai obat biasa | `dializer_single_use`, `kantong_darah` dari modul terkait atau isian koder; `alteplase_ind` diturunkan dari resep (kode KFA) | P1 | B7 | C-D02 |
| EG-18 | Tidak ada skor ADL sub-akut/kronis (12–60). Barthel di skala risiko adalah instrumen lain | Instrumen ADL klaim untuk rawat sub-akut/kronis (rehab, jiwa) | P2 | B7 | C-D02 |
| EG-24 | Invoice bisa dibuka ulang dan kunjungan bisa di-reopen tanpa memberi tahu klaim | Hash data terkirim; tanda **basi** pada klaim saat sumber berubah; final diblokir sampai data dikirim ulang | P0 | B8 | C-SM, C-S05 |
| EG-25 | Enum `KunjunganStatus` memuat `Billed`/`Claimed` tetapi tidak pernah diisi | Set `Claimed` saat terkirim; peringatan keras saat reopen kunjungan yang sudah diklaim. **✅ 2026-12-08 (`feat/eklaim-catatan-berkas`) — keputusan: status kunjungan TIDAK diubah ke `Claimed`**: papan Selesai IGD/RI/RJ (`status=Completed`), kandidat deposit kasir (`status !== "Completed"`), kontrol pasca ranap & transisi `reopen` (hanya dari `Completed`) membaca status apa adanya, sehingga `Claimed` diam-diam menyembunyikan kunjungan atau memblokir koreksi. "Sudah diklaim" diturunkan dari `eklaim.klaim_kunjungan` ([klaimTerkaitService](../src/lib/services/eklaim/klaimTerkaitService.ts)). **Pengaman reopen:** klaim Final/Terkirim → transisi `reopen` ditolak (`FORBIDDEN_STATE` + `details.klaimTerkait`) kecuali `konfirmasiKlaim: true`; `GET /kunjungan/:id/klaim-terkait` (gate sama dengan transisi status) mengisi panel [PeringatanKlaimReopen](../src/components/shared/klaim/PeringatanKlaimReopen.tsx) di dialog Batal Selesai IGD/RI/RJ (rose + centang konfirmasi wajib; tahap lebih awal = info sky). Perubahan RM sesudahnya tetap tertangkap deteksi basi (EG-24) | P1 | E7 | C-S01 |

### 2.4 Kepatuhan & berkas

| ID | Kondisi sekarang | Yang dibutuhkan | Prio | FR | Kontrak |
|---|---|---|---|---|---|
| EG-20 | TTE masih QR tiruan (`TteQr`, stempel `tteToken` di `ResumeMedik`) | Epik **E2** PRD-KEPATUHAN (PSrE/BSrE). Modul E-Klaim membaca status "ber-TTE tersertifikasi" sebagai gerbang | P0 | F3 | — |
| EG-21 | NIK pasien belum divalidasi Dukcapil (E3); Encounter SATUSEHAT masih mode tiruan/sandbox (E1) | Status validasi NIK & status Encounter episode terbaca oleh Service klaim; gerbang aktif per bulan layanan | P0 | F3 | C-S08 |
| EG-22 | Berkas klaim = generator A4 mock (`eklaim/berkas`); tidak ada penyimpanan berkas; tidak ada pencatatan pengecualian PDF | Daftar berkas dari RME + PDF `claim_print` (hash, lalu storage objek); pencatatan pengecualian beserta bukti. **Keputusan 2026-12-07:** tetap dibangun untuk **JKN Drive** (tempat berkas klaim milik BPJS, bertahap sejak Mar 2025) walau RS belum memakainya; klaim berbasis RME SATUSEHAT menyusul sebagai fitur terpisah. Manual 5.10.7 (34 method) tidak punya method unggah berkas, jadi berkas tidak lewat E-Klaim. Aturan JKN Drive (sumber sekunder, [verifikasi]): 1 PDF gabungan per SEP bernama persis No. SEP; tanpa skrip/tautan/berkas tersemat; tidak sama dengan berkas yang pernah dikirim; PDF ber-TTE tidak disimpan ulang; **tidak bisa dihapus/diganti sesudah terunggah**; JKN Drive hanya cek bentuk, bukan isi; API tidak ditemukan (unggah manual). Rancangan: tab **Berkas** di ruang kerja (tarik otomatis dari EHIS-Care, daftar periksa per jenis rawat, rakit `<No.SEP>.pdf`) + tab **Pengajuan** di Daftar Klaim (ZIP per bulan × RI/RJ, tanda sudah diunggah). **🟡 2026-12-08 (`feat/eklaim-catatan-berkas`, C-A26):** tab **Berkas klaim** di ruang kerja ✅ — tarik dari RME (**SEP** — salinan data SEP tersimpan + rujukan & jaminan kecelakaan, wajib; ditambah 2026-12-10, migrasi `20261210120000`; cetakan SEP bertanda tangan bisa diunggah sebagai jenis SEP · resume medis, lab & radiologi tervalidasi, CPPT, triase IGD, rincian tagihan & kuitansi) = PDF disusun server dari data terkini + PDF klaim E-Klaim (`claim_print`, hanya final); tarik ulang = versi naik, keterangan tetap; sidik isi → "Berubah di RME"; unggah PDF/JPG/PNG ≤ 10 MB (jenis dari byte awal) + keterangan yang bisa diubah; isi terenkripsi AES-256-GCM di `eklaim.berkas_isi` (bytea, SHA-256 diperiksa saat dibuka); dokumen wajib per episode (CPPT RI, triase bila lewat IGD, lab/rad bila ada order) = meter kelengkapan; klaim terkirim → berkas tak bisa dihapus. Sisa: rakit 1 PDF gabungan `<No.SEP>.pdf` + tab Pengajuan ZIP · pencatatan pengecualian · PDF dari RME belum ber-TTE (resume hanya menyebut status TTE DPJP) · pratinjau PDF di halaman menunggu SG-16 (CSP `object-src 'none'` → PDF diunduh) · storage objek bila volume besar | P1 | F4, F5 | C-S09 |
| EG-27 | Tidak ada daftar SEP terbit yang belum diklaim; tenggat pengajuan tidak dipantau | Kandidat klaim + hitung mundur tenggat (tanggal 10 bulan berikutnya, kedaluwarsa 6 bulan — konfirmasi Q-E13) | P0 | B1, G4 | C-A01 |

### 2.5 Monitoring, operasional & lingkup

| ID | Kondisi sekarang | Yang dibutuhkan | Prio | FR | Kontrak |
|---|---|---|---|---|---|
| EG-23 | Status BPJS & catatan pending hanya mock; `get_claim_status` butuh cons-id BPJS terpasang di E-Klaim | Status via WS bila tersedia; input manual dengan riwayat; daftar pending + penanggung jawab | P0 (manual) · P1 (WS) | G1, G2 | C-M25, C-S06 |
| EG-26 | Tidak ada pemeriksaan sebelum grouping; koder baru tahu dari hasil `36…` | Pra-cek ungroupable berbasis tabel aturan. **✅ 2026-12-08 (`feat/eklaim-catatan-berkas`):** tabel aturan [praCekIdrg](../src/lib/eklaim/praCekIdrg.ts) (kelamin · umur · prosedur pelengkap katarak/kateterisasi/PCI/stent/angioplasti · rehabilitasi) **+ pasangan diagnosa ⇄ prosedur** radioterapi (`36001x9` Z51.0 tanpa 92.20–92.27 · `36002x9` kebalikannya) & kemoterapi (`36003x9` 99.25 tanpa Z51.1) + uji; panel pra-cek tampil saat koding, dan **Grouping / Simpan & grouping kini ditahan dialog konfirmasi** ([PraCekGroupingDialog](../src/components/eklaim/ruangKerja/PraCekGroupingDialog.tsx)) bila ada temuan — koder boleh tetap lanjut (grouper penentu akhir). Sisa: TB RO `3614129/3614229` & `3615529` (aturan pelengkap belum pasti, [verifikasi]) · `36000x9` prosedur OR tak terkait diagnosa (hanya grouper) | P1 | C3 | C-E2 |
| EG-28 | Rekonsiliasi pembayaran = mock EK7 | Sumber data pembayaran BPJS nyata (format menyusul) | P2 | I2 | — |
| EG-31 | Asuransi swasta & Jamkesda dicampur di modul E-Klaim mock, padahal E-Klaim hanya jalur JKN/program pemerintah | Jalur klaim non-JKN terpisah (format per penjamin), di luar konektor E-Klaim | P2 | — | — |

### 2.6 Dokumen

| ID | Kondisi sekarang | Yang dibutuhkan | Prio | FR |
|---|---|---|---|---|
| EG-30 | [TODO-EKLAIM.md](../TODO-EKLAIM.md) memuat asumsi yang keliru (§3) | Tandai bagian yang digantikan dokumen ini; jangan dipakai sebagai acuan backend | P0 | — |

---

## 3. Koreksi asumsi lama (EG-30)

| Pernyataan di TODO-EKLAIM / mock | Fakta dari manual 5.10.x & regulasi | Akibat |
|---|---|---|
| "iDRG resmi menggantikan INA-CBG sejak 1 Okt 2025 sebagai standar grouping" | Koding & grouping iDRG dijalankan di E-Klaim (uji coba SE 936/2025), **tarif yang dibayar masih INA-CBG** (PMK 3/2023). Setiap klaim melewati iDRG **lalu** INA-CBG | INA-CBG bukan legacy; keduanya wajib |
| "Grouper iDRG = INA-Grouper REST real-time; INA-CBG = E-Klaim desktop berbasis file XML" | Keduanya lewat **satu** WS E-Klaim (`ws.php`), method `grouper` dengan parameter `grouper=idrg`/`inacbg` | Satu konektor, bukan dua adapter |
| Header `Authorization: Bearer …` | Payload terenkripsi AES-256-CBC + HMAC dengan kunci 64-hex dari setup E-Klaim | Kontrak transport berbeda total |
| "Tarif iDRG = tingkat kompetensi RS × KRIS × severity"; tipe `TingkatKompetensiRS` | WS memakai `kode_tarif` (`AP`…`RSAB`) dan `kelas_rawat` 1/2/3; tarif dihitung E-Klaim | Hapus logika tarif lokal; tambah kode tarif di profil RS |
| "KRIS sebagai kelas default" | Tidak ada nilai KRIS di WS; kelas hak 1/2/3 + naik kelas | `KelasRawat` klaim mengikuti WS |
| "Submit batch via V-Claim / VEDIKA" | Pengiriman lewat `send_claim`/`send_claim_individual` di E-Klaim; Vedika adalah sisi verifikasi BPJS | Tidak ada adapter kirim V-Claim |
| AD-19: hasil INA-CBG "estimasi, bukan untuk submission" | Hasil INA-CBG dari E-Klaim **adalah** dasar bayar saat ini; hasil iDRG juga resmi dari E-Klaim | Perbandingan memakai dua hasil resmi, bukan estimasi |
| `eraGrouper: "iDRG" \| "INA_CBG_Legacy"` | Bukan pilihan; keduanya ada per klaim | Simpan dua hasil (`grouping_run`) |
| Status "Banding Submitted/Approved/Rejected" | Istilah BPJS: pending, dispute, tidak layak | Ganti istilah; dispute = P2 |
| Rujukan Permenkes 76/2016 untuk tenggat & grouper | Sudah usang (lihat PRD-KEPATUHAN Lampiran B) | Ganti rujukan |
| `Rupiah = bigint` "dalam sen" (komentar bertentangan) | Billing memakai rupiah bulat Int | Satu konvensi: rupiah bulat |

Yang tetap benar: kode iDRG 7 digit numerik (contoh `1807119`), ICD-10-IM/ICD-9-CM-IM untuk iDRG, modul klaim
terpisah dari kasir, batch & worklist sebagai pola kerja utama.

---

## 4. Ketergantungan di luar modul E-Klaim

| Dari | Kebutuhan | Gap terkait |
|---|---|---|
| PRD-KEPATUHAN E1 (SATUSEHAT produksi) | Encounter episode terkirim & dapat dicek per kunjungan | EG-21 |
| PRD-KEPATUHAN E2 (TTE) | Status TTE tersertifikasi resume medik/ringkasan pulang | EG-20 |
| PRD-KEPATUHAN E3 (NIK) | Status validasi NIK pasien & penanda tangan | EG-21 |
| [TODO-BPJS-WS.md](../TODO-BPJS-WS.md) | SEP terbit nyata (bukan tiruan) — nomor SEP adalah kunci klaim | EG-03 |
| [TODO-BILLING-BACKEND.md](../TODO-BILLING-BACKEND.md) G-3 | Jasa dokter sebagai charge | EG-08 |
| Rekam medis RI | Log ventilator, persalinan/APGAR, transfusi, HD | EG-10, EG-15, EG-17 |

---

## 5. Urutan penutupan yang disarankan

0. **Prioritas berikutnya (2026-12-08):** EG-08 editor peta `tarif_rs` 18 kategori (pemetaan kategori/katalog → kunci `tarif_rs`, timpa per item, validasi Σ = bruto).
1. **EK-M0:** EG-29 (VM uji), EG-30 (tandai dokumen lama), jawab Q-E1–Q-E13.
2. **EK-M1:** EG-01, EG-03, EG-07, EG-19, EG-32 → lalu EG-11, EG-12, EG-13, EG-08, EG-09, EG-10 (ICU), EG-24.
3. **EK-M2:** EG-02, EG-04, EG-05, EG-06, EG-16.
4. **EK-M3:** EG-20, EG-21 (dari epik E1–E3), EG-23 (manual), EG-27, EG-33 (antrean kirim individual; kolektif menyusul Q-E6).
5. **EK-M5:** EG-10 (ventilator), EG-14, EG-15, EG-17, EG-18, EG-22, EG-25, EG-26, EG-28, EG-31.
