import { describe, expect, it } from "vitest";
import { dataBelumDiisi, halanganDaftar, kelengkapanPasien } from "./kelengkapan";

const KTP = [{ jenis: "Domisili", alamat: "Jl. Lain 2" }, { jenis: "KTP", alamat: "Jl. Mawar 1" }];
const LENGKAP = { dataLengkap: true, tanggalLahir: "1990-01-02", tempatLahir: "Malang", statusPerkawinan: "Kawin", alamat: KTP };

describe("data pasien yang belum diisi", () => {
  it("menyebut yang kosong saja", () => {
    expect(dataBelumDiisi({ tempatLahir: "", statusPerkawinan: "Kawin", alamatKtp: "Jl. Mawar 1" })).toEqual([
      "tanggal lahir",
      "tempat lahir",
    ]);
  });

  it("hanya alamat KTP yang dihitung", () => {
    expect(kelengkapanPasien(LENGKAP).belumDiisi).toEqual([]);
    expect(kelengkapanPasien({ ...LENGKAP, alamat: [KTP[0]] }).belumDiisi).toEqual(["alamat KTP"]);
  });
});

describe("halanganDaftar", () => {
  const tanpaLahir = kelengkapanPasien({ ...LENGKAP, tanggalLahir: null });
  const draf = kelengkapanPasien({ ...LENGKAP, dataLengkap: false, tempatLahir: null, tanggalLahir: null });

  it.each([
    ["RawatJalan", "Lengkapi data pasien dahulu: tanggal lahir"],
    ["RawatInap", null],
    ["IGD", null],
  ])("tanpa tanggal lahir, %s", (unit, pesan) => {
    expect(halanganDaftar(unit, tanpaLahir)).toBe(pesan);
  });

  it.each([
    ["RawatJalan", "Lengkapi data pasien dahulu: tanggal lahir, tempat lahir"],
    ["RawatInap", "Lengkapi data pasien dahulu: tanggal lahir, tempat lahir"],
    ["IGD", null],
  ])("data draf, %s", (unit, pesan) => {
    expect(halanganDaftar(unit, draf)).toBe(pesan);
  });

  it("data lengkap bisa didaftarkan ke mana saja", () => {
    const lengkap = kelengkapanPasien(LENGKAP);
    expect(["RawatJalan", "RawatInap", "IGD"].map((unit) => halanganDaftar(unit, lengkap))).toEqual([null, null, null]);
  });

  it("draf tanpa kekurangan tetap diminta diperiksa", () => {
    expect(halanganDaftar("RawatJalan", { dataLengkap: false, belumDiisi: [] })).toBe("Lengkapi data pasien dahulu");
  });
});
