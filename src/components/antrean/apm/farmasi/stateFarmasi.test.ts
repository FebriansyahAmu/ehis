import { describe, expect, it } from "vitest";
import type { KunjunganFarmasiDTO, TiketFarmasiDTO } from "@/lib/schemas/antrean/anjunganFarmasi";
import { AWAL, adaDataPasien, reducer, type AksiFarmasi } from "./stateFarmasi";

const jalan = (...aksi: AksiFarmasi[]) => aksi.reduce(reducer, AWAL);
const KUNJUNGAN: KunjunganFarmasiDTO[] = [
  { kodebooking: "261224ABCDEF", nama: "Siti A.", poli: "Poli Jantung", dokter: null },
  { kodebooking: "261224GHJKLM", nama: "Siti A.", poli: "Poli Mata", dokter: null },
];
const TIKET = { ...KUNJUNGAN[0], nomor: "FA-001" } as TiketFarmasiDTO;
const ISI_NAMA: AksiFarmasi = { type: "isi", isian: { nama: "SITI", lahir: "12/03/1968" } };
const PAKAI_NAMA: AksiFarmasi = { type: "cariDengan", cara: "nama" };
const PILIH: AksiFarmasi = { type: "pilih", kunjungan: KUNJUNGAN };

describe("anjungan farmasi", () => {
  it("mengetik menghapus pesan galat tanpa menghapus isian lain", () => {
    const s = jalan(
      { type: "isi", isian: { kode: "261224" } },
      { type: "mulai" },
      { type: "gagal", galat: { pesan: "Kode booking tidak ditemukan", takDitemukan: true } },
    );
    expect(s).toMatchObject({ sibuk: false, isian: { kode: "261224" }, galat: { takDitemukan: true } });
    expect(reducer(s, { type: "isi", isian: { kode: "2612" } })).toMatchObject({ galat: null, isian: { kode: "2612" } });
  });

  it("kembali dari pilihan kunjungan masih memegang nama yang diketik, lalu menghapusnya di beranda", () => {
    const memilih = jalan(PAKAI_NAMA, ISI_NAMA, PILIH);
    const kembali = reducer(memilih, { type: "mundur" });
    expect(kembali).toMatchObject({ layar: "nama", arah: "mundur", kunjungan: [], isian: { nama: "SITI" } });
    expect(reducer(kembali, { type: "mundur" })).toEqual(AWAL);
  });

  it("yang mencari dengan nomor kembali ke isian nomornya", () => {
    const isi: AksiFarmasi = { type: "isi", isian: { kunci: "26120007", lahir: "12/03/1968" } };
    const kembali = jalan({ type: "cariDengan", cara: "nomor" }, isi, PILIH, { type: "mundur" });
    expect(kembali).toMatchObject({ layar: "nomor", isian: { kunci: "26120007" } });
    expect(adaDataPasien(kembali)).toBe(true);
  });

  it("data pasien di layar dikenali agar bisa dihapus saat ditinggal", () => {
    expect(adaDataPasien(AWAL)).toBe(false);
    expect(adaDataPasien(jalan({ type: "isi", isian: { kode: "2" } }))).toBe(true);
    expect(adaDataPasien(jalan(PAKAI_NAMA))).toBe(true);
    expect(adaDataPasien(jalan({ type: "terbit", tiket: TIKET }))).toBe(false);
  });

  it("selesai dengan tiket, lalu kembali bersih untuk pasien berikutnya", () => {
    const s = jalan(PAKAI_NAMA, ISI_NAMA, { type: "mulai" }, { type: "terbit", tiket: TIKET });
    expect(s).toMatchObject({ layar: "tiket", sibuk: false, tiket: { nomor: "FA-001" } });
    expect(reducer(s, { type: "ulang" })).toEqual(AWAL);
  });
});
