# EHIS Antrean — Phase Roadmap

> **Source of truth untuk modul mandiri `/ehis-antrian` (Antrean Online JKN + Onsite + TaskID Antrol BPJS).**
> Dokumen ini di-update setiap menyelesaikan task. Centang `[x]` saat done, tambah catatan ringkas + tanggal.
>
> **Workflow docs:**
> - [docs/FLOW-RJ-ONSITE.md](docs/FLOW-RJ-ONSITE.md) — **Algoritma alur RJ onsite + TaskID** (acuan implementasi)
> - [docs/API-ANTREAN.md](docs/API-ANTREAN.md) — **Kontrak API edge BPJS ↔ REST internal** (adapter, method, mapping)
> - [docs/BACKEND-ANTREAN.md](docs/BACKEND-ANTREAN.md) — **Backend internal** (tabel, status, endpoint, pengirim task, pemasangan)
> - [CLAUDE.md](CLAUDE.md) — current state + module map
> - [TODO-REGISTRASI.md](TODO-REGISTRASI.md) — **Loket Pendaftaran** — modal yang di-*trigger* dari "Respon Kedatangan" + cetak SEP RJ
> - [TODO-BPJS.md](TODO-BPJS.md) — V-Claim & bridging WS BPJS (Antrol sejajar tapi WS terpisah)
> - [TECH_DEBT.md](TECH_DEBT.md) — tech debt registry
> - [TODOS_BACKEND.md](TODOS_BACKEND.md) — backend roadmap (bridging WS Antrean BPJS real)
>
> **Last updated:** 2026-12-25
> **Status:** semua halaman modul selesai dan memakai data server, kecuali daftar contoh kode poli di Referensi. Pengiriman ke BPJS masih dalam mode tiruan. Yang belum ada di [Sisa pekerjaan](#sisa-pekerjaan) dan [docs/GAP-ANTRIAN-FARM.md](docs/GAP-ANTRIAN-FARM.md).

> ### 🚦 Urutan Build (disepakati 2026-05-30, riwayat)
> **Onsite-first (2026-05-31):** `REG0` ✅ → `ANT1` (store + TaskID engine + types) → **`ANT-ONSITE`** (kiosk APM: Pasien Baru/Lama → ambil antrean → struk) → `ANT2` (Tabel Antrean + check-in admisi) → `REG`/`SEP` (lengkapi data + SEP RJ di admisi) → `ANT-RJ` (Care RJ worklist + emit T4/T5) → sisanya (`ANT3` Pengaturan · `ANT5` Monitoring · `ANT6` Referensi/HFIS · `ANT7` Display+polish). **MJKN** = thin API wrapper, dikerjakan paling akhir.
> REG0 & ANT1 boleh paralel. Task 6–7 (antrean farmasi) di-cover tapi dikerjakan setelah core flow stabil.

---

## Sisa pekerjaan

Diperiksa ke kode pada 2026-12-25. Celah berkode GF ada di [docs/GAP-ANTRIAN-FARM.md](docs/GAP-ANTRIAN-FARM.md) dan tidak diulang di sini. Fase di bawah bagian ini adalah riwayat pengerjaan.

### Menunggu akses BPJS Antrean RS

- [ ] Uji `antrean/add` dan `antrean/updatewaktu` di sandbox. Kodenya sudah ada, tetapi baru berjalan dalam mode tiruan, dan isi `antrean/add` belum dicocokkan dengan dokumen resmi ([docs/BACKEND-ANTREAN.md](docs/BACKEND-ANTREAN.md) §5).
- [ ] Sebelas endpoint yang dipanggil Mobile JKN ([docs/API-ANTREAN.md](docs/API-ANTREAN.md) §4). Baru rancangan. Sesudah ada, batas waktu check-in ikut ditegakkan.
- [ ] Tarik jadwal dokter dan kuota dari HFIS. Tarikan tiruannya sudah dihapus, dan jadwal diisi manual.
- [ ] Kode poli BPJS di halaman Referensi diambil dari BPJS. Sekarang masih daftar contoh ([refMock](src/lib/antrean/refMock.ts)). Pengiriman tidak terpengaruh karena memakai kode dari Pengaturan.
- [ ] Laporan waktu tunggu dari BPJS (`antrean/dashboard/*`).
- [ ] Pasien BPJS mandiri di anjungan: kepesertaan, rujukan, SEP, dan FRISTA atau sidik jari. Sekarang mereka selalu lewat loket.

### Fungsi harian, tidak menunggu pihak luar

Empat yang pertama ditemukan 2026-12-25, rinciannya di [TECH_DEBT.md](TECH_DEBT.md) "Modul Antrean: temuan 2026-12-25".

- [ ] Sesi login TV dan anjungan bertahan sesudah semalaman.
- [ ] Penanda pasien prioritas untuk pasien lama, booking, dan lewat petugas loket.
- [ ] Cuti dokter per tanggal, beserta tindak lanjut booking yang sudah terbit.
- [ ] Laporan per periode dan ekspornya.
- [ ] DPJP kunjungan yang sudah terdaftar bisa diganti, supaya layar poli dan kiriman BPJS mengikuti dokter yang memeriksa.
- [ ] Jadwal susulan: antrean yang terbit sebelum jadwal dokternya ada tetap gagal dikirim, walaupun dikirim ulang.
- [ ] Jejak perubahan: pelaku perubahan pos, loket, poli, dan jadwal dicatat, dan riwayat koreksi waktu tampil di Monitoring.

### Sebelum dipasang di rumah sakit

- [ ] Putuskan suara panggilan. Lisensi suara Piper bahasa Indonesia melarang pemakaian komersial.
- [ ] Putuskan nama pasien di TV poli, terutama untuk poli sensitif seperti jiwa. Sekarang tampil lengkap.
- [ ] Lengkapi jadwal dokter, kode poli BPJS, dan kode DPJP. Antrean ke dokter tanpa kode DPJP gagal dikirim, dan task berikutnya ikut tertahan.
- [ ] Buat akun untuk tiap TV dan anjungan, lalu daftarkan Piper sebagai layanan sistem.
- [ ] Uji di alat sebenarnya: layar sentuh, pencetak struk 58 dan 80 mm, kamera QR lewat `https`, dan beberapa anjungan sekaligus.
- [ ] PIN untuk Menu petugas di anjungan.

### Kecil, bisa menyusul

- [ ] Info layanan di TV (jam besuk, vaksinasi) diatur dari layar. Sekarang teks tetap di [InfoBoard](src/components/antrean/display/InfoBoard.tsx).
- [ ] Daftar putar video TV terpusat. Sekarang tersimpan per perangkat.
- [ ] Antrean list memakai siaran seperti TV. Sekarang memuat ulang tiap 10 detik.
- [ ] Urutan pos dan loket bisa diubah dari layar. Servernya sudah menerima.
- [ ] Tombol nomor loket di anjungan saat semua dokter hari itu penuh.
- [ ] Nomor antrean di kepala detail kunjungan. Worklist Rawat Jalan sudah menampilkannya.

---

## 📌 Konteks & Keputusan

**Antrean** = modul mandiri `/ehis-antrian` yang jadi **owner** seluruh antrean (online Mobile JKN/JKN-Faskes + onsite loket), **owner TaskID lifecycle Antrol BPJS**, dan **jembatan ke pendaftaran**. Modul registrasi & Care RJ tidak menulis nomor antrean — mereka hanya *consume* + meng-emit event TaskID via callback.

### Keputusan scope (2026-05-30)
| Topik | Keputusan |
|---|---|
| **Lokasi** | Modul baru `/ehis-antrian` (mandiri, accent `indigo`/`cyan`). |
| **Owner data antrean + TaskID** | Modul ini. Registrasi/Care **consume** & emit event, tidak menulis nomor. |
| **3 channel** | (1) **Onsite/APM** (kiosk, RS hit BPJS outbound `cons-id`+`secret`) — **FOKUS BATCH INI** (paling demoable + jadi mesin inti) · (2) **MJKN** online (inbound `x-token`) — **thin wrapper nanti** (MJKN tinggal hit API kita: daftar pasien + ambil antrean → simpel) · (3) **Website resmi RS** — nanti. |
| **Auth 2 arah** | Inbound MJKN→RS = `x-token`. Outbound RS→BPJS (`updatewaktu`, onsite add) = `cons-id`+`secret`+signature. Lihat [docs/API-ANTREAN.md](docs/API-ANTREAN.md) §1–2. |
| **Board loket** | **PINDAH ke sini** (tab *Antrean List*) — sebelumnya direncanakan di `/ehis-registration/antrian` (REG3). Registrasi cukup sediakan modal yang di-trigger dari "Respon Kedatangan". |
| **Jembatan ke pendaftaran** | Tombol **"Respon Kedatangan"** di Antrean List → trigger modal Pasien Baru / Daftar Kunjungan di registrasi (lihat alur di ANT4). |

### Prinsip arsitektur

> **Diganti 2026-12-23:** prinsip 1, 3, dan 5 berlaku untuk tahap purwarupa. Sekarang status dan task ditulis satu tempat di server ([mesinAntrean](src/lib/services/antrean/mesinAntrean.ts)), dan hak akses memakai izin `antrean.*`. `antreanStore` dan `emitTask` sudah tidak ada.

1. **Mock-first → swap pattern** — kontrak data 1:1 dengan respons WS Antrean BPJS (`kodebooking`, `taskid`, `waktu` ms). Zero-refactor saat backend bridging.
2. **TaskID = state machine + outbox** — emisi TaskID **otomatis dari event nyata lintas modul**, divalidasi berurutan & monoton, dikirim via outbox dgn retry. (Detail di bawah.)
3. **Single owner** — `antreanStore` reaktif (`useSyncExternalStore`) satu-satunya sumber; modul lain baca `AntreanOnlineRef` ringan + panggil `emitTask()`.
4. **Jadwal dokter = single source di Master** — buat **sub-menu baru `/ehis-master/jadwal-dokter`** yang **tarik jadwal via HFIS** (keputusan 2026-05-30). Itu jadi sumber tunggal; antrean & poli RJ hanya *consume*. Jangan duplikasi jadwal di modul antrean.
5. **Hak akses (buka loket, pos antrian)** — depend RBAC Phase B0; bangun dulu tanpa gating, marker `// TODO(RBAC-B0)`.

---

## 🔑 Referensi: TaskID Lifecycle Antrol BPJS *(dikunci — jangan ubah tanpa diskusi)*

Payload `antrean/updatewaktu`:
```jsonc
{ "kodebooking": "<dari servis tambah antrean>", "taskid": <1..7|99>, "waktu": <timestamp ms> }
```

| TaskID | Makna | Event UI pemicu (EHIS) | Modul |
|:---:|---|---|---|
| **1** | mulai waktu tunggu admisi | Pasien **BARU**: **cetak struk di APM** (= check-in/hadir) | `/ehis-antrian` (kiosk) |
| **2** | akhir tunggu admisi / mulai layan admisi | Modal **Lengkapi Data** **DIBUKA** (Respon Kedatangan) — lock saat buka, bukan simpan | `/ehis-registration` |
| **3** | akhir layan admisi / mulai tunggu poli | **BARU**: Simpan & Terbitkan SEP (kunjungan+cetak SEP) di admisi. **LAMA**: cetak struk di APM (auto-SEP, skip loket) | `/ehis-registration` / kiosk |
| **4** | akhir tunggu poli / mulai layan poli | Perawat poli klik **Panggil** (pemanggilan poli) di worklist RJ | EHIS Care (RJ) |
| **5** | akhir layan poli / mulai tunggu farmasi | Klik **Selesai Pelayanan Poli** | EHIS Care (RJ) |
| **6** | akhir tunggu farmasi / mulai layan farmasi | Farmasi mulai **menyiapkan** obat (`workflowStore`) | Farmasi |
| **7** | akhir — obat **selesai** dibuat | Obat **diserahkan** (`workflowStore`) | Farmasi |
| **99** | tidak hadir / batal | No-show setelah N panggilan / batal manual | `/ehis-antrian` |

**Aturan wajib (validasi sebelum kirim):**
- **Pasien BARU:** `1 → 2 → 3 → 4 → 5` (+ `6 → 7` bila ada obat). Check-in = **task 1**.
- **Pasien LAMA:** `3 → 4 → 5` (+ `6 → 7` bila ada obat). Check-in = **task 3** (lewati admisi tunggu/layan).
- **Berurutan & monoton:** taskid kecil harus dikirim lebih dulu; `waktu(taskN) ≤ waktu(taskN+1)`. Tolak/clamp emisi out-of-order.
- **Sisa antrean** berkurang pada **task 5**. **Pemanggilan poli** muncul pada **task 4**.
- `jenisresep: "Tidak ada" | "Racikan" | "Non racikan"` — **hanya** bila RS implementasi antrean farmasi (task 6/7). → EHIS punya modul Farmasi, jadi **di-cover & di-flag `antreanFarmasiEnabled` (default ON)**; bisa dimatikan untuk hilangkan kolom + task 6/7.
- **Deteksi Baru vs Lama** (sesuai spec resmi, lihat [docs/API-ANTREAN.md](docs/API-ANTREAN.md) §6): saat **Ambil Antrean** (`POST /antrean`), RS yang tak menemukan pasien membalas **code 202 (Pasien Baru)** → MJKN lanjut hit `POST /pasien` → RS terbitkan `norm` + pesan "datang ke admisi melengkapi RM" → MJKN ulang Ambil Antrean dgn `norm` → dapat `kodebooking`. Jadi **pasien baru online sudah punya `norm` + data minimal** sebelum tiba. Pasien Baru → titik mulai task 1; Lama → task 3.

> **Catatan lintas modul:** task 1–3 dipicu dari `/ehis-antrian` + `/ehis-registration`, **task 4–5 dari EHIS Care RJ**, **task 6–7 dari Farmasi**. Jadi `antreanStore` harus expose `emitTask(kodebooking, taskid)` yang dipanggil modul-modul itu — ini "spine" yang sama dgn Registration→Care.

---

## 🔌 Arah Integrasi & WS Surface — *RS sebagai Provider*

**Klarifikasi 2026-05-30:** RS **meng-host Web Service** yang dipanggil **Mobile JKN (inbound)**, bukan sebaliknya. Payload `BpjsPesertaAutofill` di [TODO-REGISTRASI.md](TODO-REGISTRASI.md) REG1.1 = *request body* yang **dikirim MJKN ke WS kita** untuk kasus **pasien belum punya No. RM** (pasien baru).

### Inbound — WS yang RS **ekspos**, dipanggil Mobile JKN (`x-token`) — **fokus batch ini**
Endpoint & payload 1:1 lihat [docs/API-ANTREAN.md](docs/API-ANTREAN.md) §4–5: `GET /auth/token` · `POST /antrean/status` · `POST /antrean` (Ambil — **balikan 202 = pasien baru**) · `POST /antrean/sisa` · `POST /antrean/batal` (→task 99) · `POST /antrean/checkin` (→task 1/3) · `POST /pasien` (peserta → norm) · `POST /antrean-farmasi[/status]` · `POST /jadwal-operasi/{rs,pasien}` (stub).

### Outbound — RS **memanggil** WS BPJS Antrean RS (`cons-id`+`secret`+signature)
| Endpoint | Fungsi | Channel |
|---|---|---|
| `antrean/updatewaktu` | kirim **TaskID** 1..7/99 + waktu | **semua channel** |
| `antrean/add` | RS daftarkan antrean ke BPJS | **Onsite** (nanti) |
| `antrean/dashboard/*` | lapor waktu tunggu/layan | semua |

> **Keadaan 2026-12-25:** arah keluar sudah ada di server ([antreanRs](src/lib/services/bpjs/antreanRs.ts), [taskKirimService](src/lib/services/antrean/taskKirimService.ts)) dan berjalan dalam mode tiruan sampai kredensialnya siap. Arah masuk dari Mobile JKN dan `antrean/dashboard/*` belum ada.

---

## Phase ANT0 — Scaffold Modul

**Effort:** 0.5 hari.

**Struktur rute (konvensi `(main)` + `(fullpage)`, sama seperti `/ehis-registration`):**
```
src/app/ehis-antrian/
├── (main)/                  ← layout admin (Navbar + Sidebar + tabs)
│   ├── page.tsx             → Beranda (+ tombol "Buka anjungan" dan "Layar display")
│   ├── antrean/page.tsx     → Tab Antrean List (ANT2, petugas admisi)
│   ├── pengaturan/…         → ANT3
│   ├── referensi/…          → ANT6
│   └── monitoring/…         → ANT5
└── (fullpage)/
    └── apm/page.tsx         → KIOSK APM (ANT-ONSITE) — full-screen, TANPA sidebar
```

- [x] `ModuleKey "antrian"` + `ModuleDescriptor` di [navigation.ts](src/lib/navigation.ts) (`MODULES`), accent indigo/cyan. (2026-05-31)
- [x] `antrianNav` (Beranda · Antrean List · Monitoring · Display · Pengaturan · Referensi) + `NAV_MAP`. (2026-05-31)
- [x] Route group `(main)` (layout admin + Beranda KPI/launcher + 5 stub tab `AntrianComingSoon`) + `(fullpage)` (kiosk APM, layout tanpa sidebar). (2026-05-31)

---

## Phase ANT1 — Data Contracts, Store & TaskID Engine ✅ (2026-05-31)

**Effort:** 1.5 hari · **ROI:** semua tab + wiring lintas modul bisa paralel.

- [x] `AntreanRecord` · `TaskLog` · `TaskId` · `AntreanStatus` · `CreateAntreanInput` · `AntreanOnlineRef` + `TASK_SEQUENCE`/`TASK_LABEL` di `src/lib/antrean/types.ts` (dihapus 2026-12-23).
- [x] **TaskID engine** `src/lib/antrean/antreanStore.ts` (diganti server 2026-12-23) — `emitTask(kodebooking, taskid, waktu?)`: idempoten per `(kode,taskid)` · guard urutan (`TASK_SEQUENCE` Baru 1→7 / Lama 3→7, 99 kapan saja) · clamp monoton (`waktu ≥ last+1ms`) · `nextExpectedTask()`.
- [x] **Outbox stub** — `sendToOutbox()` (mock WS sukses; status per task pending→terkirim). *(retry/gagal + edit manual → ANT5 Monitoring.)*
- [x] `antreanStore` (sessionStorage `ehis.antrean.v5`, `useSyncExternalStore`) — `createAntrean()` · `checkin()` (Baru→T1/MenungguAdmisi, Lama→T3/MenungguPoli) · `setStatus()` · `batalAntrean()` (T99) · `getAntrean()`/`getAllAntrean()`/`getAntreanByPasien()` · `toOnlineRef()`.
- [x] **Data contoh antrean dihapus (2026-12-23)** — `antreanSeed.ts` dan `seedAntrean` dicabut dari Antrean List, Beranda, Monitoring, Display, anjungan, dan Antrean farmasi; layar kosong sampai ada nomor yang diambil. Kode `SEED-*` di catatan lama di bawah sudah tidak ada.

---

## Phase ANT-ONSITE — Kiosk APM (Pasien Baru/Lama → Ambil Antrean) *(FOKUS — build pertama setelah ANT1)*

**Effort:** 3–4 hari · **inti channel onsite.** UI kiosk besar/touch, dibantu pasien/security. Depend: ANT1 ✅ (store+types), `addPatient` minimal (REG), mock V-Claim (cek peserta/rujukan) + jadwal dokter.

**Lokasi:** `/ehis-antrian/(fullpage)/apm` — **layar full-screen TANPA sidebar** (mesin kiosk). Diluncurkan dari Beranda (tombol "Buka anjungan"). Hasil `AntreanRecord` tampil di **Tab Antrean List** (`(main)/antrean`) untuk diproses admisi.

**Pilihan awal: Pasien Lama / Pasien Baru.**

> **Status ANT-ONSITE: ✅ (2026-05-31) · redesign shadcn + check-in Mobile JKN ✅ (2026-12-22, `feat/antrean-apm-redesign`).** [ApmKioskPage](src/components/antrean/apm/ApmKioskPage.tsx) mengatur langkah (reducer [apmState](src/components/antrean/apm/apmState.ts)); tiap langkah = satu berkas di [layar/](src/components/antrean/apm/layar/) dalam kerangka bersama [Layar](src/components/antrean/apm/Layar.tsx). Papan ketik layar di [papan/](src/components/antrean/apm/papan/) (angka · kode). Aturan murni + uji di [lib/antrean/apm](src/lib/antrean/apm/). Katalog poli/dokter/kuota masih [onsiteMock.ts](src/lib/antrean/onsiteMock.ts).
>
> **Alur dipersingkat ✅ (2026-12-22, branch sama)** — layar sebelum tiket: pasien lama **2** (3 bila poli atau rujukan perlu dipilih) · pasien baru **1** · check-in Mobile JKN **2**. Yang bisa dicari sistem tidak ditanyakan: booking hari ini, surat kontrol, rujukan, penjamin, dan dokter diisi [rencana.ts](src/lib/antrean/apm/rencana.ts) (murni + uji), pasien tinggal memeriksa.
>
> **Perbaikan ikut serta:** tanggal lahir pasien lama kini benar-benar dicocokkan (dulu hanya diminta) · tiket cetak tidak lagi kosong (`.print-area` di `document.body`) · kunjungan dibuat saat nomor diambil, bukan di tengah alur · BPJS tanpa rujukan diarahkan ke loket admisi, tanpa SEP contoh · layar yang ditinggal bertanya dulu sebelum menghapus isian.

### ANT-ONSITE.MJKN — Check-in Mobile JKN *(2026-12-22)*
1. [x] Beranda → **Check-in Mobile JKN** → masukkan **kode booking** (huruf kecil/spasi/tanda hubung diabaikan).
2. [x] Periksa kode: tidak ditemukan · dibatalkan · selesai · untuk tanggal lain → pesan masing-masing; 3 kali gagal → arahkan ke petugas. Sudah check-in → tiket lama ditampilkan & bisa dicetak lagi.
3. [x] Konfirmasi data (nama disamarkan) → `checkin()` → Task 3 (pasien lama) / Task 1 (pasien baru) → nomor + arahan (ruang tunggu poli / loket admisi).
4. [ ] Booking nyata dari Mobile JKN masuk lewat web service RS yang dipanggil Mobile JKN (`antrean/tambah`, backend — [TODOS_BACKEND.md](TODOS_BACKEND.md)); booking contoh sudah dihapus (2026-12-23), jadi check-in belum punya kode yang bisa dipakai sampai web service itu ada.
5. [ ] Batas waktu check-in sebelum jam praktik belum ditegakkan (menunggu kebijakan RS).

### ANT-ONSITE.Lama — Pasien Lama *(alur baru 2026-12-22)*
1. [x] **Cari** (No. RM / NIK / kartu BPJS) + **tanggal lahir**, satu layar ketik. Tidak cocok → tawarkan jalur pasien baru.
2. [x] **Booking hari ini** → langsung periksa & check-in; sudah punya nomor aktif → tiketnya ditampilkan lagi.
3. [x] **Terisi otomatis**: surat kontrol hari ini (poli + dokter) → satu rujukan berlaku (poli, dokter dengan giliran tercepat). Lebih dari satu rujukan → pasien memilih. Tanpa keduanya / Umum → satu layar [Tujuan](src/components/antrean/apm/layar/Tujuan.tsx) (poli + dokter).
4. [x] **Periksa** ([Periksa](src/components/antrean/apm/layar/Periksa.tsx)): poli, dokter, perkiraan jam, asal rujukan, penjamin bisa diganti di tempat, tombol Ubah. Kuota habis → diberi tahu, pilihan pasien tidak diganti diam-diam. Asuransi lain → loket admisi.
5. [x] **Ambil nomor** → `createAntrean` → `addKunjungan` RJ + SEP contoh (hanya BPJS ber-rujukan) → **Task 3** → tiket. BPJS tanpa rujukan → tiket mengarahkan ke loket admisi.

### ANT-ONSITE.Baru — Pasien Baru *(alur baru 2026-12-22)*
1. [x] Satu layar tanpa mengetik: sentuh **BPJS** atau **Umum** (+ centang prioritas) → **nomor berhuruf loketnya** (Loket 1 `A-01`, Loket 2 `B-01`), loket dipilih yang antreannya paling pendek + jumlah orang di depan + yang perlu disiapkan → **Task 1**, status `MenungguAdmisi`.
2. [x] Nama, poli, dan dokter **kosong** sampai diisi loket: tampil "Pasien baru" / "Poli belum dipilih" ([tampil.ts](src/lib/antrean/tampil.ts)). Task disimpan tetapi **belum dikirim** ke Antrol (`siapLapor`).
3. [x] Di loket: buka Lengkapi Data → **Task 2** · daftarkan kunjungan → `lengkapiAntrean` mengisi nama, No. RM, poli, dokter → T1 & T2 dikirim dengan jam aslinya → **Task 3**.
4. [ ] Pasien baru dari kiosk ke loket nyata: antrean masih per tab browser → lihat TECH_DEBT "Anjungan APM".

> **SEP**: Pasien **Lama** auto-terbit di **APM** (skip loket). Pasien **Baru** terbit+cetak di **loket admisi** (T3). T2 di-lock saat **modal dibuka** (Opsi A). Lihat [docs/FLOW-RJ-ONSITE.md](docs/FLOW-RJ-ONSITE.md).

---

## Phase ANT2 — Tab: Antrean List (Board Loket) ✅ (2026-05-31) *(menggantikan REG3)*

**Effort:** 2–3 hari · **inti modul.**

> **Status ANT2: ✅ (2026-05-31).** Board di [src/components/antrean/board/](src/components/antrean/board/) — `AntreanListPage` (orchestrator reaktif `useAntreanStore` + `useLoketStore` · filter status chip + counts + pencarian + DensityToggle + toast) · `LoketControlBar` (Buka/Tutup Loket + SessionBar + Shift Log popover audit) · `AntreanTable` (12 kolom, aksi Panggil/Respon/Batal, gating sesi loket) · `BatalModal` (Batal/TidakHadir + preset alasan → task 99) · `boardShared` (STATUS_META + badge + formatter). Store sesi [loketStore.ts](src/lib/antrean/loketStore.ts) (session + shiftLog + map panggilan, pola `useSyncExternalStore`+sessionStorage) · katalog [loketMock.ts](src/lib/antrean/loketMock.ts) (3 pos + loket). TSC + ESLint clean.
>
> **Redesign shadcn ✅ (2026-11-27, branch `feat/antrean-list-redesign`)** — kartu tanpa garis, aksen emerald, tombol xs/sm, angka Geist `tabular-nums`, dropdown = **Select shadcn** BARU ([ui/select.tsx](src/components/ui/select.tsx)). `LoketControlBar` = form Buka loket (Pos/Loket/Jenis via Select, Tanggal DatePicker global, **petugas = akun login** `namaTampil`, bukan teks tetap) ATAU panel loket aktif (pasien **sedang dipanggil** di loket ini + Panggil ulang/Respon langsung · **Panggil berikutnya** = MenungguAdmisi paling lama, FIFO · Riwayat shift · Tutup loket; fokus pindah ke judul panel sesudah buka/tutup). Ringkasan 4 ubin (antrean hari ini kiosk/online · menunggu admisi + terlama · dipanggil · diteruskan ke poli) · saring status (SegmenFilter + jumlah) + cari (nama/RM/**NIK**/no. kartu/kode booking) + Select **poli** & **sumber**. `AntreanTable` **12 → 7 kolom**, tabel semantik (caption, row header), wadah gulir region + header lengket, **container query < 56rem → kartu bertumpuk** (label sel via `::before`/`data-label`); urut **FIFO waktu ambil** + **lama tunggu berdetak** (amber ≥ 30 mnt, rose ≥ 60); 1 aksi utama per status + menu ⋯ `DropdownMenu`; loket tertutup → aksi mengarahkan ke form Buka loket (toast + fokus ke dropdown Pos). [AntreanSheet](src/components/antrean/board/AntreanSheet.tsx) detail (NIK disamarkan + tampilkan, kontak `tel:`, rujukan, **riwayat task Antrol** + status kirim) · [ShiftLogSheet](src/components/antrean/board/ShiftLogSheet.tsx) (ganti popover; saring jenis aksi, per jam) · `BatalModal` → Dialog + RadioGroup (jenis + alasan baku + catatan opsional; bawaan Tidak hadir bila sudah dipanggil ulang). **Aturan baru:** Batal (task 99) hanya sebelum dilayani poli (`DilayaniPoli`/`MenungguFarmasi` tak bisa dibatalkan dari loket). Toast custom → toast global. DensityToggle dihapus dari board.

### ANT2.1 Header kontrol "Buka Loket"
- [x] Pilih **Pos Antrian** · pilih **Loket** (cascading) · **Tanggal** (date input) · **Jenis Pasien** (Semua/Baru/Lama) · tombol **Buka Loket** (+ Tutup Loket). (2026-05-31)
- [x] Sesi loket aktif mengikat aksi petugas + **Shift Log** popover (audit buka/tutup/panggil/respon/batal). (2026-05-31)

### ANT2.2 Tabel antrean
- [x] Kolom: Pos·Loket · Jenis · No Antrean · **Poli Tujuan** (Antrian / Estimasi Jam / Nama Poli) · Dokter · Bayar · No RM · Nama · Kontak · Tgl Lahir · Status · Aksi. (2026-05-31)
- [x] Density tokens `m-*` + skeleton 500ms + filter status (chip + counts) + pencarian. (2026-05-31)

### ANT2.3 Aksi baris
- [x] **Panggil** → set status `DipanggilAdmisi` + catat panggilan ke loket aktif (siap tampil di Display ANT5). Hanya untuk `MenungguAdmisi`. (2026-05-31)
- [x] **Respon Kedatangan** → membuka pendaftaran pasiennya, atau form Pasien Baru bila belum punya No. RM. (ANT4, tersambung ke server 2026-12-23)
- [x] Batal / No-show → **task 99** + alasan (modal preset). (2026-05-31)

---

## Phase ANT3 — Tab: Pengaturan Antrian ✅ (2026-05-31)

**Effort:** 1.5–2 hari.

> **Status ANT3: ✅ (2026-05-31).** Tabbed UI di [src/components/antrean/pengaturan/](src/components/antrean/pengaturan/) — `PengaturanPage` (4 tab + DensityToggle + skeleton) · `MappingPosTab` (toggle poli per pos) · `PosLoketTab` (CRUD pos+loket inline edit + reset) · `HakAksesTab` (matriks 4 peran × 5 izin, enforcement stub) · `JadwalDokterTab` (read-only consume `onsiteMock` + cross-link Master). Konfigurasi pos/loket/poli diangkat ke store reaktif [posStore.ts](src/lib/antrean/posStore.ts) (`useSyncExternalStore`+sessionStorage, seed dari loketMock) → **board "Buka Loket" consume store ini** (LoketControlBar + AntreanTable loketLabel). TSC + ESLint clean.

> **Redesign shadcn ✅ (2026-12-22, `feat/antrean-monitoring-pengaturan-referensi`).** Tab di URL `?tab=pos|poli|akses|jadwal` ([antreanUi](src/components/antrean/shared/antreanUi.tsx) bersama Monitoring & Referensi). [PosLoketTab](src/components/antrean/pengaturan/PosLoketTab.tsx) kartu per pos (ubah nama di tempat, dialog tambah pos, hapus/kembalikan bawaan berkonfirmasi, loket yang sedang dibuka tak bisa dihapus) · [PemetaanPoliTab](src/components/antrean/pengaturan/PemetaanPoliTab.tsx) matriks poli × pos (menggantikan `MappingPosTab`; penanda "Belum dilayani") · [HakAksesTab](src/components/antrean/pengaturan/HakAksesTab.tsx) memisahkan yang berlaku (`registration.loket`) dari rancangan ([aksesStore](src/lib/antrean/aksesStore.ts)) · [JadwalDokterTab](src/components/antrean/pengaturan/JadwalDokterTab.tsx) sepekan, hari ini disorot. **Bug diperbaiki:** kode loket ganda sesudah ada loket yang dihapus.

> **Nomor struk per loket ✅ (2026-12-22, `feat/antrean-nomor-loket`).** Tiap loket punya huruf sendiri lintas pos (A, B, C, … lalu AA), diberikan otomatis saat loket dibuat dan bisa diubah; huruf yang sudah dipakai loket lain bertukar. Nomor `A-01`, dihitung per loket; nomor poli memakai kode poli (`JAN-01`) supaya tidak tertukar dengan huruf loket. Per pos: kelompok pasien baru yang diterima dari anjungan (BPJS · Umum · Prioritas); per loket: sakelar **Terima nomor** ([BarisLoket](src/components/antrean/pengaturan/BarisLoket.tsx)). Aturan murni + uji di [loketAntrean](src/lib/antrean/loketAntrean.ts): `pilihLoket` (antrean terpendek; kelompoknya tutup semua → loket lain) dan `giliranLoket` (antrean sendiri dulu, bila kosong **Bantu** loket lain di pos yang sama). Board: saring per loket. Pengaturan pos kini di `localStorage` (`ehis.pos.v2`), selaras antartab. **Struk tercetak otomatis** begitu nomor terbit (bawaan aktif, bisa dimatikan per mesin di Menu petugas; `ehis.apm.atur.v2`), tombolnya menjadi **Cetak ulang struk**, layar nomor kembali ke awal sesudah 15 detik. Pasien yang sudah punya nomor tidak dicetakkan sendiri. Agar tanpa dialog cetak, Chrome di mesin anjungan dijalankan dengan `--kiosk-printing`.

> **Tersambung ke API ✅ (2026-12-23, `feat/antrean-jadwal-pengaturan-api`).** Tab `?tab=pos|poli|jadwal` membaca dan menyimpan ke `/antrean/pos`, `/loket`, `/poli` lewat [usePengaturan](src/components/antrean/pengaturan/usePengaturan.ts). Tab Hak akses dihapus karena izin nyata diatur di Master → Mapping → RBAC (tautan di kepala halaman). Pemetaan poli per pos kini dipakai server untuk memilih loket. `HakAksesTab` dan `aksesStore` dihapus; `posStore` tersisa untuk Monitoring dan Beranda.

- [x] **Mapping Pos Antrian** (pos → loket → poli) — toggle chip poli per pos, live ke board. (2026-05-31)
- [x] **Tambah Pos Antrian** (CRUD pos & loket) — add/rename/hapus pos + add/hapus loket + reset. (2026-05-31)
- [x] **Hak Akses Antrian** — diatur di Master → Mapping → RBAC dengan izin `antrean.*`, dan ditegakkan server. Matriks contohnya dihapus. (2026-12-23)
- [x] **Jadwal Dokter** — view **read-only consume** dari Master `/ehis-master/jadwal-dokter` (sudah dibangun, lihat dependency) + cross-link "Kelola di Master". Grup per poli → kartu dokter → slot per hari + kuota. (2026-05-31)

---

## Phase ANT4 — Tab: Antrean List → "Respon Kedatangan" Bridge ke Registrasi ✅ (2026-05-31)

**Effort:** 2 hari · **Pair dgn** [TODO-REGISTRASI.md](TODO-REGISTRASI.md) REG1+REG2. **Kritis.**

> **Status ANT4: ✅ (2026-05-31).** `handleRespon` di [AntreanListPage](src/components/antrean/board/AntreanListPage.tsx) mencabang per No. RM → deep-link `/ehis-registration/pasien/{rm}?daftar=rj&kodebooking=...`. [PatientDashboard](src/components/registration/PatientDashboard.tsx) baca `useSearchParams` → auto-buka Daftar Kunjungan. **Dua modal registrasi yang sebelumnya stub kini persist** (REG1/REG2 minimal): [PasienBaruModal](src/components/registration/pasien-baru/PasienBaruModal.tsx) `addPatient` + prop `prefill`/`onSuccess(noRM)`; [DaftarKunjunganModal](src/components/registration/patient/modals/DaftarKunjunganModal.tsx) `addKunjungan` + prop `kodebooking` → emit T3 + status MenungguPoli + SEP + panel sukses. TSC + ESLint clean.

Tombol **Respon Kedatangan** mencabang berdasarkan ada/tidaknya No. RM:

### ANT4.1 Pasien BARU — **emit task 1** saat Respon Kedatangan, **task 2** saat modal dibuka, **task 3** saat kunjungan dibuat.

**(a) Baru via ONLINE** — sudah punya `norm` + data minimal dari WS `POST /pasien`:
- [x] Respon Kedatangan → emit T1+T2 → buka `/pasien/{norm}?daftar=rj&kodebooking=...` (auto-trigger Daftar Kunjungan). (2026-05-31)
- [x] **Lengkapi data RM** — pendaftaran ditahan bila data wajibnya kurang, dan **Lengkapi data** membuka isian pertama yang kosong ([kelengkapan](src/lib/pasien/kelengkapan.ts)). (2026-12-24)
- [x] Lanjut **Modal Daftar Kunjungan RJ** + SEP (BPJS). (2026-05-31)

**(b) Walk-in murni** — belum ada `norm` sama sekali:
- [x] Trigger **PasienBaruModal** penuh (prefill NIK/nama/penjamin dari antrean) → `addPatient` → `onSuccess(noRM)` → emit T1+T2 → buka `/pasien/{rm}?daftar=rj` → Daftar Kunjungan RJ + SEP. (2026-05-31) `BpjsPesertaAutofill` penuh = REG follow-up.

### ANT4.2 Pasien LAMA (sudah punya No. RM)
- [x] **emit task 3** saat Respon Kedatangan (idempoten dgn checkin kiosk). (2026-05-31)
- [x] Buka `/pasien/{rm}?daftar=rj&kodebooking=...` dgn **Modal Daftar Kunjungan RJ auto-trigger**. (2026-05-31)
- [x] Daftar + SEP bila BPJS (dummy `genSEP`, backend V-Claim nanti). (2026-05-31)

### ANT4.3 Wiring consume
- [x] `getAntreanByPasien(noRM)` tersedia di store; link kunjungan↔antrean via `kodebooking` (PendaftaranKunjunganInput). (2026-05-31)
- [x] Nomor antrean tampil di worklist Rawat Jalan, dan struknya bisa dicetak ulang dari tab Cetak Dokumen kunjungan. (2026-12-24)
- [x] Task 4 sampai 7 dicatat server saat kunjungan dan resep berubah status ([antreanKunjunganService](src/lib/services/antrean/antreanKunjunganService.ts)). (2026-12-23)

---

## Phase ANT-RJ — EHIS Care RJ: Worklist Actionable (Terima/Panggil/Batal + emit T4/T5) *(modul Care, fungsi BARU)*

**Effort:** 2–2.5 hari (worklist actionable + finalize/lock) · **Modul:** `/ehis-care/rawat-jalan` (bukan antrean, tapi sumber emit T4/T5). **Depend:** `emitTask` dari ANT1 (boleh distub dulu lalu disambung).

**Cek 2026-05-30:** belum ada — [RJBoard](src/components/rawat-jalan/RJBoard.tsx) read-only, kartu cuma `Link`; `RJStatus` ([data.ts:2106](src/lib/data.ts#L2106)) sumbu klinis-skrining statis, tanpa store/aksi.

> **Diganti 2026-12-23 (`feat/antrean-farmasi-api`):** `rjQueueStore` dan `antreanStore` sudah dihapus. Status antrean rawat jalan kini dari server dan mengikuti transisi kunjungan ([docs/BACKEND-ANTREAN.md](docs/BACKEND-ANTREAN.md)). Catatan di bawah adalah riwayat.

> **Status ANT-RJ: ✅ (2026-06-01).** Sumbu Antrean-Poli di store reaktif `rjQueueStore.ts` (`useSyncExternalStore`+sessionStorage, seed-if-empty deterministik, terpisah dari `RJStatus` klinis). RJBoard kini actionable: filter per `RJOrderStatus` + kartu dengan tombol **Panggil/Terima/Batal/Selesai/Buka** ([RJPatientCard](src/components/rawat-jalan/RJPatientCard.tsx)) + toast. Panggil ⇒ **emit T4**, Selesai ⇒ **emit T5** best-effort ke `antreanStore` via No. RM (mengisi timeline Monitoring/Display). Finalize/Lock di [RJPatientHeader](src/components/rawat-jalan/RJPatientHeader.tsx): **Selesaikan** (guard diagnosa ICD-10) → lock + `selesaiAt` immutable; **Batalkan Selesai** re-open. Banner terkunci di [RJRecordTabs](src/components/rawat-jalan/RJRecordTabs.tsx). TSC clean.

**Sumbu Antrean-Poli (baru, drive T4/T5):**
```
Order_Masuk ─(Panggil ⇒ T4)─▶ Dipanggil ─(Terima)─▶ Dilayani ─(Selesai Pelayanan ⇒ T5)─▶ Selesai
   └─(Batal Kunjungan)─▶ Dikembalikan_Admisi   // kembali ke loket (sekarang TIDAK fire T99)
```
- [x] Tipe `RJOrderStatus` (`Order_Masuk | Dipanggil | Dilayani | Selesai | Dikembalikan_Admisi`) — sumbu terpisah dari `RJStatus` klinis. (2026-06-01)
- [x] Tombol aksi di kartu worklist RJ: **Panggil · Terima · Batal Kunjungan** (+ Panggil Ulang · Selesai · Buka Rekam). (2026-06-01)
- [x] **Validasi: harus Panggil dulu → baru bisa Terima** (tombol Terima hanya muncul saat `Dipanggil`). Panggil = **emit T4**. (2026-06-01)
- [x] **Terima** → status `Dilayani`. (2026-06-01)
- [x] **Selesai Pelayanan Poli** → **emit T5** → `Selesai`. (2026-06-01) *(routing MenungguFarmasi bila ada resep = follow-up farmasi.)*
- [x] **Batal Kunjungan** → status `Dikembalikan_Admisi` (T99 ditunda). (2026-06-01)
- [x] Store transisi status RJ (reaktif, `useSyncExternalStore`) — `RJBoard` tidak lagi read-only. (2026-06-01)
- [x] **Mock simulasi**: seed varian `Order_Masuk` (rj-3/rj-10) & `Dipanggil` (rj-8) tanpa nambah pasien baru; badge "Order dari Admisi". (2026-06-01)

### ANT-RJ.Lock — Finalize & Lock Encounter (RJ) *(keputusan 2026-05-30)*

Tombol **Selesaikan** di header [RJPatientHeader](src/components/rawat-jalan/RJPatientHeader.tsx) (kiri tombol X, baris breadcrumb). Untuk **RJ cukup Selesaikan & lock** — **tanpa modal disposisi** (disposisi-di-tombol-Selesai = pola **RI & IGD** nanti; [DisposisiRJTab](src/components/rawat-jalan/tabs/DisposisiRJTab.tsx) tetap terpisah).

- [x] **Guard wajib sebelum lock: diagnosa (ICD-10) terisi** — tombol Selesaikan disabled + chip "Diagnosa belum lengkap" bila kosong. (2026-06-01) *(surface di sub-tab klaim = follow-up.)*
- [x] Klik **Selesaikan** → **emit T5** → `Selesai` → **lock encounter**. (2026-06-01)
- [x] Capture **`selesaiAt`** = timestamp finalize **pertama** → immutable (dipertahankan saat re-open). (2026-06-01)
- [x] **Whitelist pasca-lock** disebut di banner terkunci (rencana kontrol · surat · cetak). (2026-06-01)
- [x] **Batalkan Selesai** (re-open) → unlock; `selesaiAt` pertama dipertahankan. (2026-06-01)
- [x] Flag `locked` + `selesaiAt` di store RJ; header tampilkan "Terkunci" + tombol "Batalkan Selesai". (2026-06-01)
- [x] Kunci sesudah Selesai ditegakkan server untuk semua tulisan `clinical.*` ([route](src/lib/http/route.ts)), dan isi tab ikut terkunci di layar. Farmasi tetap bisa menyerahkan obat sesudahnya.

---

## Phase ANT-FAR — Farmasi: Antrean Farmasi (emit T6/T7) ✅ (2026-06-01) *(modul Farmasi, fungsi BARU)*

**Effort:** ~0.5 hari · **Modul:** `/ehis-care/farmasi` (sumber emit T6/T7). **Depend:** `emitTask` ANT1 + T5 dari ANT-RJ.

> **Diganti 2026-12-23 (`feat/antrean-farmasi-api`):** antrean farmasi kini di server. Pasien memasukkan kode booking di anjungan farmasi sesudah resepnya dikirim → nomor `FA-001` → dipanggil dari tab Antrean di modul Farmasi → tampil di `/ehis-antrian/display/farmasi`. `farmasiQueueStore`, FarmasiQueueBoard, dan FarmasiQueueCard dihapus. Rincian: [docs/BACKEND-ANTREAN.md](docs/BACKEND-ANTREAN.md). Catatan di bawah adalah riwayat.

> **Status ANT-FAR: ✅ (2026-06-01).** Sumbu **Antrean-Farmasi** = proyeksi reaktif dari `antreanStore` (membership = T5 done & T7 belum & bukan batal), bukan store paralel — T6/T7 jadi state ASLI di antrean. Sub-state panggil/recall (tanpa TaskID) disimpan lokal di `farmasiQueueStore.ts` (`useSyncExternalStore`+sessionStorage, `getServerSnapshot` EMPTY → SSR-safe). Tab baru **"Antrean Farmasi"** ([FarmasiViewTabs](src/components/farmasi/FarmasiViewTabs.tsx)) → board FarmasiQueueBoard (stat strip + filter status + search + toast) + kartu FarmasiQueueCard dengan aksi per status. RJ `selesaikanPoli` kini set status antrean → `MenungguFarmasi` saat T5. Seed 2 pasien tahap farmasi (SEED-FAR-101 T5, SEED-FAR-102 T6) di `antreanSeed` (dihapus 2026-12-23). TSC + ESLint clean.

Sumbu Antrean-Farmasi (T6/T7 = state asli antrean, di-drive Worklist):
```
Menunggu_Farmasi ─(Panggil loket)─▶ Dipanggil ─(telaah disetujui ⇒ T6, Worklist)─▶ Disiapkan ─(serah terima ⇒ T7, Worklist)─▶ Selesai
```
- [x] Pasien **otomatis masuk** antrean farmasi setelah dokter poli **Selesai** (T5) → status antrean `MenungguFarmasi`. (2026-06-01)
- [x] **Panggil / Panggil Ulang** ke loket farmasi (recall counter, tanpa TaskID). (2026-06-01)
- [x] **T6/T7 di-drive dari Worklist klinis** (penyatuan 2026-06-01): telaah **Disetujui** → `emitFarmasiTask(noRM, 6)` · **serah terima / dispensasi** → `emitFarmasiTask(noRM, 7)` + status `Selesai`. Emit best-effort by No. RM (order IGD/RI tanpa antrean RJ = no-op). ([FarmasiOrderTabs](src/components/farmasi/FarmasiOrderTabs.tsx))
- [x] **Board Antrean Farmasi** = panggil antrian (`Panggil`/`Panggil Ulang`, tanpa TaskID) + **monitor** status `Disiapkan`/`Diserahkan` yang mengikuti Worklist. Tombol T6/T7 dipindah ke Worklist. (2026-06-01)
- [x] Guard urutan dijamin engine `emitTask` (T6 wajib setelah T5, T7 setelah T6) + idempoten. (2026-06-01)
- [x] Seed nyambung: SEED-FAR-101 (Dewi RM-2025-034, resep `rj2-rx-1`) & SEED-FAR-102 (Budiman RM-2025-021, resep `rj1-rx-1`) → drivable end-to-end via Worklist. SEED-MAT-002 (Slamet) di-repoint ke RM-2025-022 agar tak bentrok. (2026-06-01)

---

## Phase ANT5 — Tab: Monitoring Status Antrian ✅ (2026-05-31)

**Effort:** 1.5 hari.

> **Status ANT5: ✅ (2026-05-31).** [src/components/antrean/monitoring/](src/components/antrean/monitoring/) — `MonitoringPage` (KPI compliance + filter kirim + search + grid kartu) · `TaskTimeline` (sequence 1..7/99 per kodebooking, node terisi/belum + waktu + attempt + error) · `TaskEditModal` (koreksi waktu monoton + kirim ulang) · `monitoringShared` (KirimBadge + fmt). Store: `resendTask` (mock sukses, attempts+1) + `editTaskWaktu` (validasi monoton) di [antreanStore](src/lib/antrean/antreanStore.ts). Seed demo sudah dihapus (2026-12-23). TSC + ESLint clean.

> **Redesign shadcn ✅ (2026-12-22, `feat/antrean-monitoring-pengaturan-referensi`).** Ubin status = saringan · [lama tiap tahap](src/components/antrean/monitoring/WaktuTahap.tsx) (median jarak antar task + tunggu poli ≤ 60 menit) · daftar dengan jejak task 1–7, yang gagal di atas · rincian menempel di kanan (Sheet bila < 1280 px) · kirim ulang per task / per antrean / semua · koreksi waktu diketik. Logika murni + uji [monitorTask](src/lib/antrean/monitorTask.ts). **Bug diperbaiki:** koreksi waktu kini menolak waktu yang belum terjadi, dan task yang waktunya berubah kembali "Antre kirim" (dulu tetap "Terkirim" padahal BPJS memegang waktu lama). `TaskTimeline`/`TaskEditModal` dihapus.

> **Tersambung ke API ✅ (2026-12-23, `feat/antrean-monitoring-beranda-api`).** [PapanMonitor](src/components/antrean/monitoring/PapanMonitor.tsx) membaca `/antrean/monitoring` per tanggal (`?tanggal=`, muat perubahan tiap 15 detik). Kirim ulang per task, per antrean, atau semuanya; koreksi waktu beralasan dan tercatat. Koreksi yang ditolak BPJS kini tampil sendiri dan bisa dikirim ulang. Hitungan di [monitoring.ts](src/lib/antrean/monitoring/monitoring.ts), menggantikan `monitorTask`.

- [x] List antrean + **Task Antrian** per kodebooking (timeline task 1..7/99 + waktu). (2026-05-31)
- [x] **Monitoring pengiriman task** — status terkirim/gagal/pending per task, jumlah attempt, error WS. (2026-05-31)
- [x] **Task editable** — koreksi waktu manual + **re-send** (perbaiki compliance bila WS gagal). Validasi monoton. (2026-05-31)
- [x] KPI compliance: % task terkirim, jumlah gagal/pending, rata-rata jeda antar-tahap. (2026-05-31)

---

## Phase ANT6 — Tab: Referensi (HFIS / Mobile JKN) ✅ (2026-05-31)

**Effort:** 1 hari.

> **Status ANT6: ✅ (2026-05-31).** [src/components/antrean/referensi/](src/components/antrean/referensi/) — `ReferensiPage` (3 tab) · `PoliHfisTab` (mapping RS↔BPJS dari [refMock.ts](src/lib/antrean/refMock.ts) + search) · `MobileJknTab` (kapasitas/kuota per poli **derive dari Master Jadwal Dokter** + summary) · `JadwalHfisTab` (tombol Tarik & Sinkron → `syncFromHFIS` mengisi Master + last-synced + cross-link). Semua read-only / consume Master. TSC + ESLint clean.

> **Redesign shadcn ✅ (2026-12-22, `feat/antrean-monitoring-pengaturan-referensi`).** Tab di URL `?tab=poli|mjkn|jadwal`: padanan kode poli (kode berbeda disorot, salin) · kapasitas per hari/sepekan per poli ([kapasitas](src/lib/antrean/kapasitas.ts) + uji; dokter cuti/nonaktif tak lagi dihitung) · tarik jadwal HFIS menampilkan & mengonfirmasi dulu jadwal yang akan tertimpa.

> **Jadwal dari server ✅ (2026-12-23, `feat/antrean-jadwal-pengaturan-api`).** Kapasitas Mobile JKN dihitung dari jadwal dokter di database. Tarikan HFIS tiruan dihapus; tabnya menyatakan belum tersambung sampai web service BPJS siap.

- [x] **Referensi Poli HFIS** (mock) — mapping poli RS ↔ poli BPJS + search. (2026-05-31)
- [x] **Referensi Mobile JKN** — kapasitas/kuota JKN & non-JKN per poli + jam praktik (derive dari Master). (2026-05-31)
- [~] **Jadwal Dokter HFIS** — tabnya ada dan menyatakan belum tersambung. Tarikan tiruannya dihapus 2026-12-23, dan yang nyata ada di [Sisa pekerjaan](#sisa-pekerjaan).

---

## 🧩 Dependency: Sub-menu Master Jadwal Dokter ✅ (2026-05-31) *(prasyarat ANT3/ANT6)*

**Effort:** 1–1.5 hari · **Modul:** `/ehis-master` (bukan antrean, tapi diperlukan antrean).

> **Status: ✅ (2026-05-31).** Sub-menu `/ehis-master/jadwal-dokter` (group "Sumber Daya", icon CalendarDays). Store single source [jadwalDokterStore.ts](src/lib/master/jadwalDokterStore.ts) (`useSyncExternalStore`+sessionStorage, seed 15 dokter selaras kode antrean) · HFIS mock sync (`syncFromHFIS` + cap waktu) · grid mingguan 7 hari × dokter ([WeeklyGrid](src/components/master/jadwal-dokter/WeeklyGrid.tsx)) · edit slot+kuota ([SlotEditModal](src/components/master/jadwal-dokter/SlotEditModal.tsx)) · API consume `getJadwalDokter`/`getSlotFor`/`getJadwalDokterFor`/`hariFromTanggal`. ANT3.4 `JadwalDokterTab` kini **consume store ini** (bukan onsiteMock lagi). TSC + ESLint clean.

> **Tersambung ke API ✅ (2026-12-23, `feat/antrean-jadwal-pengaturan-api`).** [JadwalDokterPage](src/components/master/jadwal-dokter/JadwalDokterPage.tsx) membaca dan menyimpan `master.jadwal_dokter`: jadwal baru, sesi per hari, status, hapus. `jadwalDokterStore`, `WeeklyGrid`, dan `SlotEditModal` dihapus, diganti tabel sepekan bersama di [shared/jadwal-dokter](src/components/shared/jadwal-dokter/).

- [x] Sub-menu baru `/ehis-master/jadwal-dokter` + item di `masterNav` (group "Sumber Daya"). (2026-05-31)
- [~] Jadwal tersimpan di database sebagai satu sumber untuk anjungan, Display, dan antrean. Tarik dari HFIS belum ada, lihat [Sisa pekerjaan](#sisa-pekerjaan).
- [x] Expose `getJadwalDokterFor(poli|dokter, tanggal)` + `getSlotFor` untuk di-consume Antrean (estimasi jam) & RJ. (2026-05-31)
- [x] Anjungan menghitung perkiraan jam dari jadwal di database ([jadwal](src/lib/antrean/aturan/jadwal.ts)). Katalog contohnya dihapus. (2026-12-23)

---

## Phase ANT7 — Display Antrean + Beranda + Polish ✅

**Effort:** 1.5 hari.

> **Status Display: ✅ (2026-05-31).** Layar full-screen `(fullpage)/display` (TANPA sidebar, sejajar pola APM) di [src/components/antrean/display/](src/components/antrean/display/) — `DisplayScreen` (jam live + toggle suara/fullscreen + Exit) · `CurrentCallHero` (nomor raksasa + loket tujuan + flash sky/amber saat panggil/recall) · `RecentCallsList` (panggilan terakhir, animasi masuk) · `DisplayTicker` (running text) · `displayShared` (`buildCalls` join antrean+panggilan · `useAnnouncer` **TTS Web Speech id-ID** · reduced-motion via `useSyncExternalStore`). Stub `(main)/display` dihapus → nav "Display" kini ke layar penuh. TSC + ESLint clean.

> **Redesign shadcn + video + jadwal dokter ✅ (2026-12-22, `feat/antrean-display-redesign`).** Netral dengan satu aksen: hanya panel panggilan yang berwarna (hijau laut), panggilan ulang = lencana kuning; panel memakai Card/Item/Badge/Separator shadcn, tema terang/gelap ([displayTema](src/components/antrean/display/displayTema.ts), [display.module.css](src/components/antrean/display/display.module.css) mengatur susunan TV mendatar · TV tegak · bertumpuk). **Video:** [PanelMedia](src/components/antrean/display/PanelMedia.tsx) memutar daftar berkas yang disimpan di browser TV itu, orientasi dibaca dari videonya, video rusak dilewati, suara dipelankan saat nomor diumumkan. **Jadwal:** [JadwalPanel](src/components/antrean/display/JadwalPanel.tsx) dari Master Jadwal Dokter, status praktik berjalan, lalu hari praktik berikutnya. **Pengaturan:** [AturDisplaySheet](src/components/antrean/display/AturDisplaySheet.tsx). Logika murni + uji di [lib/antrean/display](src/lib/antrean/display/). **Bug diperbaiki:** panggilan lama diumumkan ulang saat pasien di panel utama selesai dilayani.

- [x] **Display antrean** (layar tunggu): nomor dipanggil per loket + animasi flash + **TTS opsional** (toggle suara) + recall flash. (2026-05-31)
- [x] **Beranda** modul: KPI + quick-nav + sumber bar — sudah dibangun di ANT0 ([AntrianBerandaPage](src/components/antrean/beranda/AntrianBerandaPage.tsx)). **Didesain ulang 2026-12-23**: sorotan pasien menunggu · perlu ditindaklanjuti · alur pasien · poli dan loket hari ini · menu; pratinjau struk dihapus.
- [x] **Beranda tersambung ke server (2026-12-23, `feat/antrean-monitoring-beranda-api`)** — semua angka dari antrean hari ini di server, kartu mengikuti izin akun, menu disaring izin. Rincian [docs/BACKEND-ANTREAN.md §4](docs/BACKEND-ANTREAN.md#beranda).
- [x] **Display tersambung ke server (2026-12-23, `feat/antrean-display-api`)** — panggilan tiba lewat SSE begitu petugas memanggil, bel lalu nomor dibacakan Piper (cadangan suara peramban), pilihan tahap per TV, jadwal dokter dari server. Rincian [docs/BACKEND-ANTREAN.md §4](docs/BACKEND-ANTREAN.md#display).
- [x] **Nomor farmasi + Display farmasi (2026-12-23, `feat/antrean-farmasi-api`)** — nomor `FA-001` satu urutan untuk semua loket farmasi, layar `/ehis-antrian/display/farmasi` bernama pasien dengan peran `DisplayFarmasi`.
- [x] **Anjungan farmasi (2026-12-24, `feat/antrean-farmasi-api`)** — `/ehis-antrian/apm/farmasi`, akun berperan `AnjunganFarmasi`: kode booking, atau nama dan tanggal lahir, untuk kunjungan hari ini yang resepnya sudah dikirim. Kartu resep menandai pasien yang belum mengambil nomor, petugas bisa memberi nomor dari sana. Celahnya di [docs/GAP-ANTRIAN-FARM.md](docs/GAP-ANTRIAN-FARM.md).
- [x] **Celah antrean farmasi ditutup (2026-12-24, `feat/antrean-farmasi-celah`)** — 12 dari 15: satu antrean per kunjungan (bukan per pasien per hari), poliklinik didaftarkan sendiri, QR di struk dan cetak ulang, cari dengan No. RM/NIK/kartu, Lewati, pos farmasi per depo, pengingat tanpa nomor, batal resep yang dikembalikan. Sisa GF-07 (menunggu keputusan masa tebus resep), GF-18 dan GF-19 (menunggu sandbox BPJS).
- [x] **Booking yang tidak datang dan kunjungan yang tertinggal (2026-12-24, `feat/antrean-booking-lanjutan`)** — antrean hari sebelumnya ditutup otomatis, Tidak hadir ikut membatalkan kunjungan, daftar Belum selesai untuk rawat jalan, pilihan tanggal di Antrean list, tab Struk di Pengaturan, TV memberi tahu bila pilihannya sudah tidak ada. Celah berikutnya GF-35 sampai GF-44 di [docs/GAP-ANTRIAN-FARM.md](docs/GAP-ANTRIAN-FARM.md).
- [x] **GF-35, GF-37, GF-38, GF-41 sampai GF-44 (2026-12-24, `feat/antrean-celah-lanjutan`)** — Worklist Rawat Jalan memuat sampai 500 kunjungan, satu jalur pembatalan untuk semua unit yang memeriksa semua catatan rekam medis, task 5 memakai waktu keluar dari dokter, sumber antrean Loket, waktu keluar sebelum diterima ditolak, dan tanda tak dikenal lepas sesudah identitas terisi. Celah berikutnya GF-45 sampai GF-51.
- [x] **GF-46 (2026-12-25, `feat/batal-kunjungan-berbayar`)** — kunjungan yang rekam medisnya sudah diisi atau uangnya belum dikembalikan tidak bisa dibatalkan, kunjungan yang sudah dibatalkan tidak menerima pembayaran, dan refund tidak boleh melebihi uang yang dipegang.
- [x] **Nomor poli + Display poliklinik (2026-12-23, `feat/antrean-display-poli`)** — kunjungan didaftarkan → nomor poli menurut kode polinya (`INT-01`), bisa dicetak dari layar hasil pendaftaran; layar `/ehis-antrian/display/poli` menampilkan nomor, nama pasien, dan dokter, disaring per TV. Rincian [docs/BACKEND-ANTREAN.md](docs/BACKEND-ANTREAN.md#display-poliklinik).
- [x] Keadaan memuat, kosong, dan gagal di tiap tab. Jejak perubahan dipindah ke [Sisa pekerjaan](#sisa-pekerjaan).

---

## 🔗 Integrasi Lintas Modul

- **→ [TODO-REGISTRASI.md](TODO-REGISTRASI.md)**: Respon Kedatangan men-trigger PasienBaru (REG1) & DaftarKunjungan+SEP RJ (REG2); board loket pindah ke sini (REG3 di-deprecate).
- **→ EHIS Care (RJ)** ✅: task 4 saat pasien dipanggil atau diterima, dan task 5 saat kunjungan diselesaikan atau pasiennya mengambil nomor farmasi. Dicatat server.
- **→ Farmasi** ✅: task 6 saat resep ditelaah, dan task 7 saat resep terakhir diserahkan. Dicatat server.
- **→ `/ehis-master/jadwal-dokter`** ✅: satu sumber jadwal dokter, diisi manual sampai HFIS tersambung.
- **→ [TODO-BPJS.md](TODO-BPJS.md)**: Antrol WS sejajar V-Claim — share kredensial bridging, endpoint terpisah.
- **→ Backend**: arah keluar ke BPJS sudah ada dalam mode tiruan. Web service untuk Mobile JKN belum ada, lihat [Sisa pekerjaan](#sisa-pekerjaan).
