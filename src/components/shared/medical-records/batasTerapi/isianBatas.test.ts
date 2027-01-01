import { describe, expect, it } from "vitest";
import type { KeputusanBatasDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { isianAwal, keInput, kelengkapan, periksaIsian, type IsianBatas } from "./isianBatas";

const KONTEKS = { hariIni: "2027-01-02", kebijakanAda: true, pemutusId: "p1", saksiAda: false };

const BERLAKU: KeputusanBatasDTO = {
  id: "lama", aksi: "Tetapkan", status: "TanpaRjp", dasar: "PermintaanKeluarga", alasan: "Gagal multiorgan", waliNama: "Budi", waliHubungan: "Anak", waliKontak: null,
  informasi: ["Kondisi", "Akibat"], perawatan: null, terapi: { Transfusi: "TidakDimulai" }, tim: [{ pegawaiId: "p2", nama: "dr. Andi" }], konsultan: [], konsultasiPada: null,
  nomorSk: "SK-1", saksi: "Ns. Dewi", catatan: "Lama", isianLama: [], tempat: "Melati", perawatanIni: true, dokter: "dr. Rina", petugas: "dr. Rina", pada: "2027-01-01T00:00:00Z",
};

const terisi = (isi: Partial<Omit<IsianBatas, "status">> = {}) => ({ ...isianAwal(BERLAKU), status: "TanpaRjp" as const, ...isi });

const belum = (isian: IsianBatas) => kelengkapan(isian, periksaIsian(isian, KONTEKS)).filter(({ medan }) => medan).map(({ judul }) => judul);

describe("isian awal", () => {
  it("melanjutkan keputusan yang berlaku, tetapi penjelasan dan catatannya diisi ulang", () => {
    expect(isianAwal(BERLAKU)).toMatchObject({ menggantikan: "lama", status: "TanpaRjp", waliNama: "Budi", informasi: [], catatan: "" });
  });

  it("mulai kosong bila sebelumnya resusitasi penuh", () => {
    expect(isianAwal({ ...BERLAKU, status: "Penuh" })).toMatchObject({ menggantikan: "lama", status: null, alasan: "", waliNama: "" });
  });
});

describe("yang dikirim ke server", () => {
  it("membuang isian yang tidak berlaku untuk resusitasi penuh", () => {
    expect(keInput({ ...terisi(), status: "Penuh" })).toMatchObject({ dasar: null, alasan: "", waliNama: "", terapi: {}, tim: [] });
  });

  it("membuang data wali dan tim bila pasien memutuskan sendiri", () => {
    expect(keInput(terisi({ dasar: "KeinginanPasien", konsultasiPada: "2027-01-01" }))).toMatchObject({ waliNama: "", tim: [], konsultasiPada: null });
  });

  it("membuang rencana kenyamanan bila statusnya diganti", () => {
    expect(keInput(terisi({ perawatan: "Obat nyeri" })).perawatan).toBe("");
  });
});

describe("kelengkapan", () => {
  it("hanya meminta status sebelum status dipilih", () => {
    expect(belum(isianAwal(null))).toEqual(["Status"]);
  });

  it("menyebut bagian yang belum lengkap", () => {
    expect(belum(terisi())).toEqual(["Penjelasan", "Tim dan konsultasi", "Saksi"]);
    expect(belum(terisi({ terapi: {} }))).toEqual(["Penjelasan", "Saksi"]);
  });

  it("tidak meminta isian yang sudah tidak tampil", () => {
    const pindahKePasien = terisi({ dasar: "KeinginanPasien", konsultan: [{ pegawaiId: "p3", nama: "dr. Sari" }], informasi: ["Kondisi", "Akibat", "Pilihan", "BisaDiubah"] });
    expect(periksaIsian(pindahKePasien, { ...KONTEKS, saksiAda: true })).toEqual({});
    expect(belum(pindahKePasien)).toEqual(["Saksi"]);
  });

  it("tidak meminta apa pun lagi untuk resusitasi penuh", () => {
    expect(belum({ ...isianAwal(null), status: "Penuh" })).toEqual([]);
  });
});
