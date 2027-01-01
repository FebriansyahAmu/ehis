import { describe, expect, it } from "vitest";
import { konsultasiBelum, periksaKeputusan, type IsianKeputusan, type KonteksKeputusan } from "./aturan";
import { KODE_INFORMASI } from "./dasar";
import { KODE_TERAPI, TERAPI, TETAP_DIBERIKAN, tulisDibatasi } from "./terapi";

const KONTEKS: KonteksKeputusan = { hariIni: "2027-01-01", kebijakanAda: true, pemutusId: "dr-icu" };

const isian = (ubah: Partial<IsianKeputusan> = {}): IsianKeputusan => ({
  status: "TanpaRjp",
  dasar: "KeinginanPasien",
  alasan: "Kanker paru stadium IV",
  waliNama: "",
  waliHubungan: "",
  informasi: KODE_INFORMASI,
  perawatan: "",
  terapi: {},
  tim: [],
  konsultan: [],
  konsultasiPada: null,
  ...ubah,
});

const keluarga = (ubah: Partial<IsianKeputusan> = {}) =>
  isian({ dasar: "PertimbanganMedis", waliNama: "Siti", waliHubungan: "Istri", ...ubah });

const salah = (i: IsianKeputusan, konteks: Partial<KonteksKeputusan> = {}) => Object.keys(periksaKeputusan(i, { ...KONTEKS, ...konteks })).toSorted();

describe("isian keputusan resusitasi", () => {
  it("status wajib dipilih, dan resusitasi penuh tidak meminta isian lain", () => {
    expect(salah(isian({ status: null }))).toEqual(["status"]);
    expect(salah(isian({ status: "Penuh", dasar: null, alasan: "", informasi: [] }))).toEqual([]);
  });

  it("tanpa RJP meminta dasar, alasan medis, dan semua hal yang wajib dijelaskan", () => {
    expect(salah(isian({ dasar: null, alasan: "  ", informasi: ["Kondisi"] }))).toEqual(["alasan", "dasar", "informasi"]);
    expect(salah(isian())).toEqual([]);
  });

  it("keluarga atau wali wajib tercatat bila bukan pasien yang memutuskan", () => {
    expect(salah(keluarga({ waliNama: "", waliHubungan: " " }))).toEqual(["waliHubungan", "waliNama"]);
    expect(salah(keluarga())).toEqual([]);
  });

  it("perawatan kenyamanan wajib menyebut perawatan yang tetap diberikan", () => {
    expect(salah(isian({ status: "Kenyamanan" }))).toEqual(["perawatan"]);
    expect(salah(isian({ status: "Kenyamanan", perawatan: "Morfin untuk sesak" }))).toEqual([]);
  });
});

describe("terapi yang dibatasi", () => {
  const lengkap = { terapi: { Ventilasi: "Dihentikan" as const }, tim: ["dr-b"], konsultan: ["dr-etik"], konsultasiPada: "2026-12-31" };

  it("ditutup selama keputusan Direktur belum diisi", () => {
    expect(salah(keluarga(lengkap), { kebijakanAda: false })).toEqual(["terapi"]);
    expect(salah(keluarga(lengkap))).toEqual([]);
  });

  it("meminta tim yang merawat dan tim konsultasi, kecuali pasien memutuskan sendiri", () => {
    expect(salah(keluarga({ terapi: lengkap.terapi }))).toEqual(["konsultan", "konsultasiPada", "tim"]);
    expect(salah(keluarga({ ...lengkap, tim: ["dr-icu"] }))).toEqual(["tim"]);
    expect(salah(isian({ terapi: lengkap.terapi }))).toEqual([]);
  });

  it("tim konsultasi tidak boleh dokter yang merawat atau yang memutuskan", () => {
    expect(salah(keluarga({ ...lengkap, konsultan: ["dr-b"] }))).toEqual(["konsultan"]);
    expect(salah(keluarga({ ...lengkap, konsultan: ["dr-icu", "dr-etik"] }))).toEqual(["konsultan"]);
  });

  it("tanggal konsultasi berpasangan dengan dokternya dan tidak sesudah hari ini", () => {
    expect(salah(keluarga({ konsultan: ["dr-etik"] }))).toEqual(["konsultasiPada"]);
    expect(salah(keluarga({ konsultasiPada: "2026-12-30" }))).toEqual(["konsultan"]);
    expect(salah(keluarga({ ...lengkap, konsultasiPada: "2027-01-02" }))).toEqual(["konsultasiPada"]);
  });

  it("tidak memuat perawatan yang dilarang dihentikan", () => {
    const daftar = Object.values(TERAPI).join(" ").toLowerCase();
    for (const dilarang of TETAP_DIBERIKAN) expect(daftar).not.toContain(dilarang.toLowerCase());
    expect(KODE_TERAPI).toHaveLength(11);
  });

  it("ditulis menurut urutan daftar, bukan urutan dipilih", () => {
    expect(tulisDibatasi({ Antibiotik: "TidakDimulai", Ventilasi: "Dihentikan" })).toBe("Ventilasi mekanis (dihentikan), Antibiotik (tidak dimulai)");
  });
});

describe("konsultasi yang belum dicatat", () => {
  it.each([
    ["TanpaRjp", "PertimbanganMedis", [], true],
    ["TanpaRjp", "PertimbanganMedis", ["dr-etik"], false],
    ["TanpaRjp", "KeinginanPasien", [], false],
    ["Penuh", "PertimbanganMedis", [], false],
    ["TanpaRjp", null, [], false],
  ] as const)("%s, %s, %j → %s", (status, dasar, konsultan, hasil) => {
    expect(konsultasiBelum({ status, dasar, konsultan })).toBe(hasil);
  });
});
