# EHIS — Flow Rawat Jalan Onsite (APM) + TaskID BPJS

> Algoritma acuan implementasi alur pendaftaran RJ onsite (kiosk APM) → admisi → poli → farmasi → selesai, dengan emisi TaskID Antrol BPJS (1–7/99).
> Pendamping: [TODO-ANTREAN.md](../.docs/TODO-ANTREAN.md) · [TODO-REGISTRASI.md](../.docs/TODO-REGISTRASI.md) · [docs/API-ANTREAN.md](API-ANTREAN.md) · [contracts/WS-ANTREAN-RS.md](../contracts/WS-ANTREAN-RS.md)
> **Last updated:** 2026-12-24 (Fase 2: kunjungan untuk hari lain menjadi booking dan pasiennya check-in; Fase 4: pasien mengambil nomor `FA-001` di anjungan farmasi dengan kode booking). **Scope:** channel **Onsite/APM**; booking Mobile JKN masih data contoh.

---

## Ringkasan titik emit TaskID

| Task | Makna | Dipicu di | Modul |
|:--:|---|---|---|
| **1** (Baru) | mulai tunggu admisi | **Cetak struk di APM** (= check-in/hadir) | `/ehis-antrian` (kiosk) |
| **2** (Baru) | mulai layan admisi | **Modal "Lengkapi Data" DIBUKA** (Respon Kedatangan) | `/ehis-registration` |
| **3** (Baru) | selesai admisi / mulai tunggu poli | **Simpan & Terbitkan SEP** (data lengkap + kunjungan + **cetak SEP**) | `/ehis-registration` |
| **3** (Lama) | mulai tunggu poli | **Cetak struk di APM** (auto-SEP + kunjungan di APM, skip loket) | `/ehis-antrian` (kiosk) |
| 4, 5 | mulai layan poli · selesai poli | Panggil · Selesaikan | EHIS Care RJ |
| 6, 7 | mulai layan farmasi · obat selesai | Siapkan/Racik · Serah obat | Farmasi |
| 99 | tidak hadir / batal | No-show / batal | `/ehis-antrian` |

**Aturan urutan:** Baru `1→2→3→4→5` (+`6→7` bila resep) · Lama `3→4→5` (+`6→7`). Sisa antrean ↓ di **T5**, pemanggilan poli muncul di **T4**.
**Kunci penting (grounded BPJS/RS, 2026-05-31):**
- **T1 (Baru) & T3 (Lama) dipicu di APM** saat cetak struk (= check-in/hadir, sesuai fitur check-in Mobile JKN V2).
- **T2 (Baru)** dikunci saat **modal Lengkapi Data DIBUKA** (bukan saat simpan) → `T2−T1` = waktu tunggu admisi murni.
- **SEP**: Pasien **Baru** → cetak di **admisi (T3)**. Pasien **Lama** → **auto-terbit di APM (T3)**, skip loket (pola RS modern: tunggu turun 45→11 mnt).

---

## Algoritma

```text
══════════════════════════════════════════════════════════════
 FASE 1 — KIOSK APM (Onsite)            [/ehis-antrian]  → T1(Baru)/T3(Lama) di sini
══════════════════════════════════════════════════════════════
Prinsip: yang bisa dicari sistem tidak ditanyakan. Pasien memeriksa, bukan mengisi.

PROSEDUR KioskAmbilAntrean():
  pilih ← "Pasien Lama" | "Pasien Baru" | "Check-in Mobile JKN"

  JIKA "Pasien Lama":                                 # 2 layar; 3 bila poli/rujukan perlu dipilih
    pasien ← cari(noRM | NIK | noKartuBPJS, tglLahir) # nomor saja tidak cukup
    JIKA tidak cocok → pesan + tawarkan "Pasien Baru"; ULANGI
    antrean ← antreanHariIni(pasien)
    JIKA antrean == Booked → periksa(booking) → checkin(antrean); SELESAI
    JIKA antrean aktif → tampilkan tiket yang sudah ada; SELESAI

    penjamin ← kartu BPJS aktif ? "BPJS" : "Umum"
    JIKA BPJS:
      JIKA ada surat kontrol untuk hari ini → poli + dokter dari surat kontrol
      JIKA ada tepat 1 rujukan berlaku      → poli dari rujukan, dokter = giliran tercepat
      JIKA ada > 1 rujukan berlaku          → pasien memilih rujukan   # satu-satunya saat rujukan ditanyakan
    JIKA poli belum diketahui → pasien memilih poli + dokter (satu layar)

    PERIKSA satu layar: poli, dokter, perkiraan jam, penjamin (bisa diganti), tombol Ubah
      dokter pilihan pasien / surat kontrol yang kuotanya habis → diberi tahu, TIDAK diganti diam-diam
    antrean ← ambilAntrean({pasien, penjamin, noKartu?, noRujukan?, poli, dokter})
    buatKunjungan(unit=RJ, kodebooking); JIKA BPJS & rujukan ada → terbitkanSEP()
    emitTask(kodebooking, 3)                          # ⏱ T3 di APM = mulai tunggu poli
    antrean.status ← MenungguPoli                     # BPJS tanpa rujukan: tiket mengarahkan ke loket dulu

  JIKA "Pasien Baru":                                 # 1 layar, tanpa mengetik
    penjamin ← "BPJS" | "Umum"
    prioritas? ← centang "Lansia, penyandang disabilitas, atau ibu hamil"
    loket ← pilihLoket(prioritas ? "Prioritas" : penjamin)   # loket penerima yang antreannya paling pendek
    antrean ← ambilAntrean({jenis:Baru, penjamin, loket})    # nomor = huruf loket: Loket 1 "A-01", Loket 2 "B-01"; nama, poli, dokter KOSONG
    emitTask(kodebooking, 1)                          # ⏱ T1 = check-in/hadir, mulai tunggu admisi
      → disimpan, BELUM dikirim ke Antrol sampai poli + dokter diisi di loket
    antrean.status ← MenungguAdmisi

  JIKA "Check-in Mobile JKN":                         # 2 layar
    booking ← periksa(kodeBooking)                    # tidak ada | batal | selesai | tanggal lain | sudah check-in
    pasien memeriksa data booking → checkin(booking)  # T3 (Lama) / T1 (Baru)

  cetakTiket(antrean); antrean → masuk TABEL ANTREAN

══════════════════════════════════════════════════════════════
 FASE 2 — ADMISI: Check-in + Kunjungan + SEP   [/ehis-registration]
══════════════════════════════════════════════════════════════
PROSEDUR AdmisiProses(antrean):                       # HANYA pasien BARU (Lama sudah selesai di APM)
  petugas pilih baris di Tabel Antrean:
    [Panggil]  → status DipanggilAdmisi               # manggil nomor, TANPA task
    [Respon Kedatangan] → bukaModal "Lengkapi Data RM"(prefill draft)
        onOpen → emitTask(kodebooking, 2)             # ⏱ T2 = MULAI layan admisi (lock saat modal DIBUKA)
        status ← DilayaniAdmisi

  di dalam modal: isiBiodata(pasien)                  # pasien baru tidak mengetik apa pun di kiosk
  daftarkanKunjungan(poli, dokter)
    → lengkapiAntrean(kodebooking, {noRM, nama, poli, dokter})   # nomor loket (A-01) kini punya tujuan
    → T1 & T2 yang tertahan dikirim dengan jam aslinya
  [Simpan & Terbitkan SEP]:
    buatKunjungan(unit=RJ, kodebooking)               # = order ke poli
    terbitkanSEP() + cetakSEP()                       # SEP cetak HANYA di sini
    emitTask(kodebooking, 3)                          # ⏱ T3 = selesai admisi / mulai tunggu poli
    antrean.status ← MenungguPoli
  # kunjungan kini membawa kodebooking (link antrean ↔ encounter)

  JIKA tanggal kunjungan > hari ini (rawat jalan, paling jauh 90 hari):
    antrean.status ← Booked; nomor poli + struk terbit untuk tanggal itu   # tanpa task
    pada harinya → checkin(antrean) di anjungan, atau tombol Hadir di Antrean list
      Umum | BPJS ber-SEP → MenungguPoli (T3)
      BPJS tanpa SEP      → MenungguAdmisi, nomor loket (T1 bila pasien baru)

  # waktu tunggu admisi = T2 − T1 ; waktu layan admisi = T3 − T2

══════════════════════════════════════════════════════════════
 FASE 3 — POLI            [/ehis-care/rawat-jalan]
══════════════════════════════════════════════════════════════
PROSEDUR PoliLayani(kunjungan):                       # worklist RJ, status awal: Order_Masuk
  AKSI Panggil:
    emitTask(kodebooking, 4)                          # pemanggilan poli = mulai layan poli
    status ← Dipanggil
  AKSI Terima  [VALIDASI: status harus == Dipanggil]:
    status ← Dilayani → buka alur klinis (asesmen·CPPT·diagnosa·resep)
  AKSI Batal Kunjungan:
    status ← Dikembalikan_Admisi                      # (belum fire T99)

  AKSI Selesaikan (tombol header):
    GUARD: diagnosa ICD-10 utama WAJIB terisi          # else tombol disabled
    emitTask(kodebooking, 5)                          # selesai poli → sisa antrean berkurang
    selesaiAt ← now   (IMMUTABLE)
    lockKunjungan()                                   # read-only; whitelist: kontrol·surat·cetak
    status ← (ada resep ? MenungguFarmasi : Selesai)
  AKSI Batalkan Selesai:
    unlockKunjungan()                                 # selesaiAt TIDAK berubah

══════════════════════════════════════════════════════════════
 FASE 4 — FARMASI (hanya jika ada resep)   [/ehis-care/farmasi]
══════════════════════════════════════════════════════════════
PROSEDUR AmbilNomorFarmasi(kodebooking dari QR/ketikan | nama atau No. RM/NIK/kartu + tanggal lahir):   [/ehis-antrian/apm/farmasi]
  GUARD: kunjungan hari ini, sudah diperiksa, ada resep berjalan
  JIKA nomor farmasi sudah ada → tampilkan nomor yang sama
  JIKA status == DilayaniPoli  → emitTask(kodebooking, 5); status ← MenungguFarmasi
  nomorFarmasi ← "FA-" + urutan hari ini            # satu urutan untuk semua loket
  cetak struk

PROSEDUR Farmasi(kunjungan):
  AKSI Siapkan/Racik:
    emitTask(kodebooking, 6)                          # mulai layan farmasi
    set jenisresep ∈ {Racikan, Non-racikan}
  AKSI Panggil berikutnya:                            # hanya resep yang sudah ditelaah
  AKSI Panggil lebih awal (resep belum ditelaah):     # satu pasien, dipilih petugas; tanpa task
  AKSI Lewati (pasien dipanggil, tidak datang):
    pindah ke urutan paling belakang                  # tanpa task
  AKSI Serahkan obat:
    JIKA masih ada resep berjalan → tetap di antrean farmasi; SELESAI AKSI
    emitTask(kodebooking, 7)                          # obat terakhir diserahkan
    status ← Selesai   (episode kunjungan close)

══════════════════════════════════════════════════════════════
 TASKID ENGINE (dipanggil lintas modul)    [mesinAntrean + aturan/alur]
══════════════════════════════════════════════════════════════
FUNGSI emitTask(kodebooking, taskid, waktu=now):
  log ← getTaskLog(kodebooking)
  JIKA log.has(taskid)          → RETURN              # idempoten
  JIKA ¬urutanSah(log, taskid)  → WARN/REJECT         # Baru:1→5, Lama:3→5, (+6→7)
  JIKA waktu < log.lastWaktu    → waktu ← log.lastWaktu + 1ms   # clamp monoton + warn
  log.simpan({taskid, waktu, kirim:"pending"})
  outbox.enqueue → POST /antrean/task (updatewaktu)   # retry; backend (mock=stub)

ATURAN: Baru 1→2→3→4→5 (+6→7) · Lama 3→4→5 (+6→7)
        sisa antrean ↓ di T5 · pemanggilan poli muncul di T4

══════════════════════════════════════════════════════════════
 EXCEPTION
══════════════════════════════════════════════════════════════
no-show (≥N panggilan / lewat jam praktik)  → emitTask(kodebooking, 99)
batal antrean (kiosk/MJKN/loket)            → emitTask(kodebooking, 99)
```

---

## State antrean (status machine)

```
Booked ─(check-in admisi)─▶ [Baru: MenungguAdmisi → DilayaniAdmisi → MenungguPoli]
                            [Lama: ──────────────────────────────▶ MenungguPoli]
MenungguPoli ─(Panggil)─▶ Dipanggil ─(Terima)─▶ Dilayani ─(Selesai Pelayanan)─▶ MenungguFarmasi
MenungguFarmasi ─(Siapkan)─▶ DilayaniFarmasi ─(Serah)─▶ Selesai
   (tanpa resep: Dilayani ─(Selesai)─▶ Selesai)
   (kapan saja: ─▶ TidakHadir | Batal | Dikembalikan_Admisi)
```

## Catatan implementasi
- **Mock-first**: kiosk & store di client; `emitTask` outbox = stub (backend swap → `updatewaktu`).
- **Onsite**: RS hit BPJS `antrean/add` (outbound, `cons-id`+`secret`) — backend. **MJKN**: hit API kita (`x-token`) — thin wrapper nanti.
- **SEP**: pasien **Baru** terbit+cetak di admisi (T3); pasien **Lama** auto-terbit di APM (T3, skip loket). **Draft patient** (`dataLengkap:false`) dilengkapi di admisi (Baru).
- **T2 di-lock saat modal Lengkapi Data DIBUKA** (Opsi A, bukan saat simpan) → waktu tunggu admisi akurat.
- **Lock encounter**: read-only kecuali rencana kontrol · penerbitan surat · cetak. `selesaiAt` immutable; "Batalkan Selesai" unlock tanpa ubah `selesaiAt`.
