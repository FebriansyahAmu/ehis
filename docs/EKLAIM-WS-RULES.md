# E-Klaim Web Service — RULES (aturan menulis panggilan ke E-Klaim)

> **Baca SEBELUM menulis atau mengubah integrasi E-Klaim.** Aturan kanonik; menang bila konflik dengan pola
> mock lama di `src/lib/eklaim/*Adapter.ts`. Kontrak teknis: [EKLAIM-WS-CONTRACTS.md](EKLAIM-WS-CONTRACTS.md) ·
> kebutuhan: [PRD-EKLAIM-INTEGRASI.md](PRD-EKLAIM-INTEGRASI.md) · gap: [EKLAIM-GAP.md](EKLAIM-GAP.md).
> Pola sama dengan [BPJS-WS-RULES.md](BPJS-WS-RULES.md) agar kedua konektor seragam.

---

## Peta lapis

```
FE (src/lib/api/eklaim/*)        ← fetch ke BFF, tanpa kunci, tanpa enkripsi
   │ /api/v1/eklaim/...
ROUTE (src/app/api/v1/eklaim/*)  ← RBAC eklaim.* · Zod · Result→HTTP. TIPIS
   ▼
SERVICE (src/lib/services/eklaim/*) ← OTAK: tahap klaim · gerbang kepatuhan · kunci per noSep ·
   │        │                          builder payload · audit · antrean kirim · sinkron
   ▼        ▼
KONEKTOR    DAL (src/lib/dal/eklaim/*) ← Prisma schema `eklaim`
(src/lib/eklaim/server/*: enkripsi → POST ws.php → dekripsi → Result)
   ▼
Server E-Klaim di LAN RS → pusat data Kemenkes & BPJS
```

| Lapis | Boleh | Tidak boleh |
|---|---|---|
| Route | RBAC, validasi input, petakan `Result` | Tahu kunci; memanggil konektor langsung |
| Service | Pilih mode, bangun payload dari DB, audit, kunci, antrean, update tahap | Mengenkripsi sendiri |
| Konektor | Enkripsi, POST, dekripsi, verifikasi signature, parse amplop | Menyentuh DB, tahu aktor/sesi |
| DAL | Baca/tulis `eklaim.*` | Memanggil HTTP |

---

## EKL-R1 — Kunci & URL hanya di server

Kunci 64-hex dan URL `ws.php` hanya ada di server (DB terenkripsi, bootstrap env). Tidak boleh `NEXT_PUBLIC_*`,
tidak boleh diimpor komponen `"use client"`. File konektor memakai `import "server-only"`. UI konfigurasi bersifat
**tulis-saja**: kunci yang tersimpan tidak pernah dibaca kembali ke browser.

## EKL-R2 — Browser → BFF → konektor

Tidak ada panggilan langsung browser → E-Klaim. Satu titik masuk untuk RBAC, audit, kunci, dan penanganan galat.

## EKL-R3 — Berlapis Route → Service → Konektor

Sama dengan seluruh aplikasi ([API-RULES](API-RULES.md), [BACKEND-FLOWS](BACKEND-FLOWS.md)). Service adalah
satu-satunya lapis yang memegang konektor dan DAL sekaligus.

## EKL-R4 — Panggilan E-Klaim di luar transaksi DB

Pola: (a) tx pendek catat niat/kunci → (b) panggil E-Klaim di luar tx → (c) tx kedua tulis hasil (tahap,
`grouping_run`, audit). Pengiriman (`send_claim*`) dan pengiriman massal lewat **antrean** dengan status per klaim,
bukan satu permintaan HTTP panjang. Satu klaim hanya boleh punya satu panggilan tulis berjalan (kunci per `noSep`).

## EKL-R5 — Payload dibangun server dari data tersimpan

Builder per method membaca kunjungan, SEP, invoice Final, koding, dan konfigurasi dari DB. Isian browser hanya
berupa **niat** (mis. "grouping stage 2 dengan top-up X"), bukan nilai klaim. Nama method diambil dari satu
konstanta (ejaan manual perlu diverifikasi, lihat C-M). Payload terkirim disimpan sebagai snapshot tanpa identitas
(`eklaim.data_snapshot`) beserta hash.

## EKL-R6 — Satu pipeline kriptografi

Satu fungsi enkripsi dan satu fungsi dekripsi untuk semua method ([C-T2/C-T3](EKLAIM-WS-CONTRACTS.md)).
Signature dibandingkan dengan waktu konstan. Respons di-parse Zod per method; bentuk tak dikenal = galat, bukan
`any`. Uji pulang-pergi terhadap contoh PHP manual sebelum dipakai.

## EKL-R7 — Mode & lingkungan

- `EKLAIM_MODE=mock|dev|prod`. `mock` = bentuk respons sama tanpa jaringan (CI & kerja harian).
- **`dev` memakai instance E-Klaim uji terpisah** (laptop pengembang atau VM uji), bukan E-Klaim produksi RS. `new_claim` dengan SEP nyata di
  E-Klaim produksi menciptakan klaim nyata.
- `?mode=debug` dan `enable_debug=1` **dilarang** di produksi (payload terkirim tanpa enkripsi).
- Instance uji boleh di laptop pengembang (`http://localhost/E-Klaim/ws.php`, tersambung 2026-12-04) atau di mesin/VM lain.
- **Klaim terikat ke instance tempat ia dibuat** (`eklaim.klaim.mode`). Panggilan untuk klaim yang mode-nya beda dari
  mode konektor ditolak di `panggilTeraudit` (galat `MODE`, tanpa jaringan). Jangan "memindahkan" klaim antar
  instance dengan mengubah kolom `mode`: hapus klaim tiruan di EHIS lalu buat ulang di instance tujuan.
- **Setiap perubahan konektor/kontrak diuji ulang terhadap instance dev** dengan `npm run eklaim:uji-kontrak`
  (bentuk respons diperiksa Zod + kunci asing yang lolos `.passthrough()`), lalu ws.php tiruan disamakan dengan
  bentuk nyata. Mode `prod` ditolak skrip uji.

## EKL-R8 — Jaringan & rotasi kunci

- Server E-Klaim di segmen jaringan terbatas; hanya IP server EHIS yang boleh mengakses `ws.php`.
- Kunci diganti berkala (bulanan). Karena E-Klaim hanya menyimpan satu kunci aktif, rotasi = **pergantian
  serentak**: hentikan antrean → ganti kunci di E-Klaim → simpan kunci baru di EHIS → uji panggilan baca → lanjutkan
  antrean. Tanggal rotasi terakhir ditampilkan; pengingat bila > 30 hari.

## EKL-R9 — Audit setiap panggilan, tanpa isi sensitif

Satu baris `eklaim.audit_log` per panggilan: method, hash `noSep`, hash request, `error_no`, kode, durasi, percobaan,
aktor, peran, mode. **Jangan** `console.log` payload: berisi NIK koder, nomor kartu, nama, tanggal lahir, dan
diagnosa (data kesehatan = data pribadi spesifik, UU PDP 27/2022).

## EKL-R10 — Retry hanya untuk transport

Retry terbatas (≤2x, jeda bertambah) hanya untuk timeout/koneksi ke server E-Klaim dan `E2029`. Galat bisnis
(`E20xx` lain) tidak di-retry. Circuit breaker: gagal transport beruntun → konektor ditandai turun, antrean
ditahan, UI menampilkan status koneksi.

## EKL-R11 — E-Klaim adalah sumber kebenaran hasil

Hasil grouping, tarif, status final, dan status kirim berasal dari E-Klaim. EHIS **tidak menghitung tarif INA-CBG
atau iDRG sendiri**. Simulasi lokal hanya boleh diberi label "estimasi". Setelah galat tahap (`E2009`, `E2011`,
`E2038`, `E2039`) atau saat detail dibuka dengan `lastPulledAt` lama, EHIS menarik ulang `get_claim_data` lebih
dulu (koder bisa saja menyunting langsung di aplikasi E-Klaim).

## EKL-R12 — Idempoten

- Sebelum `new_claim`, cek klaim untuk SEP itu (DB lokal, lalu `get_claim_data`). Duplikat (`E2003/E2007`) milik
  episode yang sama → **adopsi** klaim yang ada, bukan buat baru.
- Pengiriman ulang klaim yang sudah `sent` tidak dilakukan; status dibaca dulu.

## EKL-R13 — Waktu

Semua tanggal ke E-Klaim = jam dinding RS (`YYYY-MM-DD HH:mm:ss`) lewat `rsParts`. Tidak boleh `toISOString`,
`getUTC*`, atau menempel `Z` (aturan Waktu [CLAUDE.md](../CLAUDE.md)).

## EKL-R14 — Gerbang kepatuhan ditegakkan di Service

Syarat final/kirim (SEP terbit, kunjungan selesai, invoice Final, SITB, lalu mulai bulan layanan wajib: resume
ber-TTE, NIK terverifikasi, Encounter SATUSEHAT terkirim) dicek di Service saat `claim_final` dan kirim, bukan hanya
disembunyikan di UI. Ringkasan kesiapan yang sama dipakai worklist agar pengguna tahu sebabnya.
