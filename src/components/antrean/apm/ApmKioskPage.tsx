"use client";

// ANT-ONSITE — Anjungan pendaftaran mandiri (docs/FLOW-RJ-ONSITE.md).
//   Pasien lama → nomor + tanggal lahir → periksa → tiket (booking, surat kontrol, rujukan dicari sistem)
//   Pasien baru → nomor loket admisi (A-01 = Loket 1), loketnya dipilihkan sistem; biodata diisi petugas
//   Mobile JKN  → kode booking → periksa → check-in
// Nomor terbit = pasien hadir: Baru → T1 (tunggu admisi) · Lama → T3 (tunggu poli).

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from "react";
import { buildSeedAntrean } from "@/lib/antrean/antreanSeed";
import { checkin, createAntrean, getAllAntrean, getAntrean, seedAntrean, tempatkanLoket } from "@/lib/antrean/antreanStore";
import { pasienAnjungan } from "@/lib/antrean/apm/contohPasien";
import {
  cariDokter, dasarDipakai, gantiPenjamin, perluPilihRujukan, pilihTujuan, rencanaAwal, susunRencana, type PasienAnjungan, type Rencana,
} from "@/lib/antrean/apm/rencana";
import { antreanPasien, orangDiDepan, periksaBooking, type HasilBooking } from "@/lib/antrean/apm/tiket";
import { adaLoket, pilihLoket, type KelompokPasien } from "@/lib/antrean/loketAntrean";
import { estimasiDilayani, getPoli } from "@/lib/antrean/onsiteMock";
import { getPosList, usePosStore } from "@/lib/antrean/posStore";
import type { AntreanRecord, CaraBayar } from "@/lib/antrean/types";
import type { PatientMaster } from "@/lib/data";
import { addKunjungan } from "@/lib/registration/registrationStore";
import { cn } from "@/lib/ui/utils";
import { useLayarMenyala } from "../display/displayShared";
import { AWAL, reducer, type Isian, type Tiket } from "./apmState";
import { DialogDiam } from "./DialogDiam";
import { KepalaApm } from "./KepalaApm";
import { LangkahApm } from "./LangkahApm";
import { Beranda, type PilihanAwal } from "./layar/Beranda";
import { LayarBooking } from "./layar/Booking";
import { CariPasien } from "./layar/CariPasien";
import { LayarPasienBaru } from "./layar/PasienBaru";
import { PeriksaBooking, PeriksaRencana } from "./layar/Periksa";
import { LayarRujukan } from "./layar/Rujukan";
import { LayarTiket } from "./layar/LayarTiket";
import { LayarTujuan } from "./layar/Tujuan";
import { MenuPetugas } from "./MenuPetugas";
import { PapanKetikProvider } from "./papan/konteks";
import { useDiam } from "./useDiam";
import { useFullscreen } from "./useFullscreen";

/** Tanpa sentuhan selama ini → pasien ditanya; tanpa jawaban → layar kembali ke awal. */
const BATAS_DIAM = 60_000;
const HITUNG_DIAM = 20;
/** Sentuhan ganda tidak boleh ikut menekan tombol di layar berikutnya. */
const JEDA_SENTUH = 400;

const teksHariIni = () => new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

/** Nomor SEP contoh: penerbitan nyata menunggu V-Claim. Hanya untuk BPJS yang rujukannya sudah ada. */
function contohSep(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `SEP-${ymd}-${Math.floor(Math.random() * 9000) + 1000}`;
}

/** Tandai hadir; pasien lama langsung punya kunjungan rawat jalan tanpa melewati loket. */
function hadirkan(rec: AntreanRecord): AntreanRecord {
  // Booking pasien baru sudah bernomor, tetapi tetap harus mengantre di salah satu loket.
  if (rec.jenisPasien === "Baru" && !rec.loket) {
    const t = pilihLoket(getPosList(), rec.caraBayar, getAllAntrean());
    if (t) tempatkanLoket(rec.kodebooking, { pos: t.pos.kode, loket: t.loket.kode });
  }
  if (rec.jenisPasien === "Lama" && rec.pasien.noRM) {
    const bpjs = rec.caraBayar === "BPJS";
    addKunjungan(rec.pasien.noRM, {
      unit: "Rawat Jalan", dokter: rec.dokter, poli: rec.poli, keluhan: "",
      penjamin: bpjs ? "BPJS" : "Umum/Mandiri", noPenjamin: rec.noKartu,
      noSEP: bpjs && rec.noRujukan ? contohSep() : undefined,
      noRujukan: rec.noRujukan, kodebooking: rec.kodebooking,
    });
  }
  checkin(rec.kodebooking);
  return getAntrean(rec.kodebooking) ?? rec;
}

/** Pasien lama: nomor antrean poliklinik. */
function ambilNomor(p: PasienAnjungan, r: Rencana): AntreanRecord | null {
  const dokter = cariDokter(r.kodeDokter);
  const poli = getPoli(dokter?.poliKode ?? "");
  if (!dokter || !poli) return null;
  return hadirkan(createAntrean({
    jenisPasien: "Lama", sumber: "Onsite", caraBayar: r.caraBayar,
    pasien: { noRM: p.noRM, nik: p.nik, nama: p.nama, tglLahir: p.tglLahir, kontak: p.kontak },
    noKartu: r.caraBayar === "BPJS" ? p.bpjs?.noKartu : undefined,
    noRujukan: dasarDipakai(r)?.nomor,
    kodepoli: poli.kode, poli: poli.nama, kodedokter: dokter.kode, dokter: dokter.nama,
    estimasiDilayani: estimasiDilayani(dokter, r.caraBayar),
  }));
}

/** Pasien baru: nomor loket yang antreannya paling pendek. Identitas, poliklinik, dan dokter dilengkapi petugas. */
function ambilNomorLoket(caraBayar: CaraBayar, kelompok: KelompokPasien): AntreanRecord | null {
  const t = pilihLoket(getPosList(), kelompok, getAllAntrean());
  if (!t) return null;
  return hadirkan(createAntrean({
    jenisPasien: "Baru", sumber: "Onsite", caraBayar, pasien: { nama: "" }, poli: "", dokter: "",
    loket: { pos: t.pos.kode, loket: t.loket.kode, huruf: t.loket.huruf },
  }));
}

export default function ApmKioskPage() {
  const [s, kirim] = useReducer(reducer, AWAL);
  const layarPenuh = useFullscreen();
  const daftarPos = usePosStore();
  useLayarMenyala();
  // Booking Mobile JKN contoh harus ada di sini juga: tab anjungan punya penyimpanan sendiri.
  useEffect(() => seedAntrean(buildSeedAntrean()), []);

  const ulang = useCallback(() => kirim({ type: "ulang" }), []);
  const { sisa, lanjut } = useDiam({ aktif: s.layar !== "beranda" && s.layar !== "tiket", batas: BATAS_DIAM, hitung: HITUNG_DIAM, onHabis: ulang });

  const berpindah = useRef(0);
  useLayoutEffect(() => {
    berpindah.current = performance.now();
  }, [s.layar]);
  const tahanSentuhanGanda = (e: React.SyntheticEvent) => {
    if (performance.now() - berpindah.current > JEDA_SENTUH) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const mulai = (layar: PilihanAwal) => {
    layarPenuh.enter(); // hanya boleh diminta browser saat ada sentuhan
    kirim({ type: "ke", layar });
  };

  const terbitkan = (rec: AntreanRecord, asal: Tiket["asal"]) => {
    const diDepan = rec.status === "MenungguAdmisi" ? orangDiDepan(rec, getAllAntrean()) : undefined;
    kirim({ type: "ke", layar: "tiket", ubah: { tiket: { rec, asal, diDepan } } });
  };

  /** Pasien cocok → langsung ke layar yang masih perlu jawabannya; yang bisa dicari sistem tidak ditanyakan. */
  const bukaPasien = (data: PatientMaster) => {
    const kini = new Date();
    const pasien = pasienAnjungan(data, kini);
    const punya = antreanPasien(pasien.nik, getAllAntrean(), teksHariIni());
    if (punya?.status === "Booked") return kirim({ type: "ke", layar: "periksa", ubah: { pasien, rencana: null, booking: punya } });
    if (punya) return terbitkan(punya, "ulang");
    // Kembali lalu maju lagi dengan pasien yang sama: pilihannya jangan hilang.
    const lama = s.pasien?.nik === pasien.nik ? s.rencana : null;
    if (perluPilihRujukan(pasien)) return kirim({ type: "ke", layar: "rujukan", ubah: { pasien, rencana: lama, booking: null } });
    const rencana = lama ?? rencanaAwal(pasien, kini);
    kirim({ type: "ke", layar: rencana.poliKode ? "periksa" : "tujuan", ubah: { pasien, rencana, booking: null } });
  };

  const cekBooking = (kode: string): HasilBooking => {
    const hasil = periksaBooking(kode, getAllAntrean(), teksHariIni());
    if (hasil.jenis === "siap") kirim({ type: "ke", layar: "periksa", ubah: { pasien: null, rencana: null, booking: hasil.rec } });
    if (hasil.jenis === "sudahCheckin") terbitkan(hasil.rec, "ulang");
    return hasil;
  };

  const checkinBooking = (kode: string) => {
    // Diperiksa lagi: loket bisa saja membatalkan atau melayani booking ini sesudah layar dibuka.
    const hasil = periksaBooking(kode, getAllAntrean(), teksHariIni());
    if (hasil.jenis === "siap") terbitkan(hadirkan(hasil.rec), "checkin");
    else if (hasil.jenis === "sudahCheckin") terbitkan(hasil.rec, "ulang");
    else kirim({ type: "mundur" });
  };

  const isi = (isian: Partial<Isian>) => kirim({ type: "isi", isian });
  const kembali = () => kirim({ type: "mundur" });
  const dasar = { onKembali: kembali, onMulaiLagi: ulang };
  const { pasien, rencana, booking } = s;

  const tampil = () => {
    switch (s.layar) {
      case "beranda":
        return <Beranda onPilih={mulai} />;
      case "cari":
        return <CariPasien isian={s.isian} onIsi={isi} onKembali={kembali} onKetemu={bukaPasien} onPasienBaru={() => mulai("baru")} />;
      case "rujukan":
        return pasien && (
          <LayarRujukan
            daftar={pasien.dasar} pilihan={rencana?.dasar ?? null}
            onPilih={(r) => kirim({ type: "ke", layar: r ? "periksa" : "tujuan", ubah: { rencana: susunRencana(pasien, r, new Date()) } })}
            {...dasar}
          />
        );
      case "tujuan":
        return pasien && rencana && (
          <LayarTujuan rencana={rencana} onPilih={(d) => kirim({ type: "ke", layar: "periksa", ubah: { rencana: pilihTujuan(rencana, d, pasien) } })} {...dasar} />
        );
      case "periksa":
        if (booking) {
          return <PeriksaBooking rec={booking} dariKode={s.riwayat.includes("booking")} onCheckin={() => checkinBooking(booking.kodebooking)} onKembali={kembali} />;
        }
        return pasien && rencana && (
          <PeriksaRencana
            pasien={pasien} rencana={rencana}
            onPenjamin={(c) => kirim({ type: "ubah", rencana: gantiPenjamin(rencana, c, new Date()) })}
            onUbah={() => kirim({ type: "ke", layar: "tujuan" })}
            onAmbil={() => {
              const rec = ambilNomor(pasien, rencana);
              if (rec) terbitkan(rec, "ambil");
            }}
            {...dasar}
          />
        );
      case "baru":
        return (
          <LayarPasienBaru
            tutup={!adaLoket(daftarPos)}
            adaPrioritas={adaLoket(daftarPos, "Prioritas")}
            onAmbil={(c, prioritas) => {
              const rec = ambilNomorLoket(c, prioritas ? "Prioritas" : c);
              if (rec) terbitkan(rec, "ambil");
            }}
            onKembali={kembali}
          />
        );
      case "booking":
        return <LayarBooking kode={s.isian.kode} onIsi={(kode) => isi({ kode })} onPeriksa={cekBooking} onKembali={kembali} />;
      case "tiket":
        return s.tiket && <LayarTiket tiket={s.tiket} onSelesai={ulang} />;
    }
  };

  return (
    <PapanKetikProvider>
      <div data-accent="teal" className="@container flex h-full flex-col bg-slate-50 text-foreground">
        <KepalaApm>{s.layar === "beranda" && <MenuPetugas layarPenuh={layarPenuh} />}</KepalaApm>
        <LangkahApm state={s} onKe={(layar) => kirim({ type: "ke", layar, arah: "mundur" })} />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden" onClickCapture={tahanSentuhanGanda} onPointerDownCapture={tahanSentuhanGanda}>
          <div
            key={s.layar}
            className={cn(
              "flex min-h-0 flex-1 animate-in flex-col duration-300 ease-out fade-in-0 motion-reduce:animate-none",
              s.arah === "maju" ? "slide-in-from-right-6" : "slide-in-from-left-6",
            )}
          >
            {tampil()}
          </div>
        </main>
      </div>
      <DialogDiam sisa={sisa} onLanjut={lanjut} onSelesai={ulang} />
    </PapanKetikProvider>
  );
}
