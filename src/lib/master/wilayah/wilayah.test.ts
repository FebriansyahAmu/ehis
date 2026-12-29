import { describe, expect, it } from "vitest";
import { potongCocok, uraiCari } from "./cari";
import { jenisWilayah, kelompokkanWilayah } from "./jenis";
import { indukKode, jalurKode, kodeWilayahSah, ruasKode, tingkatKode } from "./kode";

describe("kode wilayah", () => {
  it("menerima kode bertitik dari provinsi sampai desa saja", () => {
    for (const kode of ["71", "71.73", "71.73.01", "71.73.01.1001"]) expect(kodeWilayahSah(kode)).toBe(true);
    for (const kode of ["", null, undefined, "7", "7173", "71.7", "71.73.01.10", "71.73.01.1001.1", "71.7a", "71."]) expect(kodeWilayahSah(kode)).toBe(false);
  });

  it("menurunkan jalur, induk, tingkat, dan ruas", () => {
    expect(jalurKode("71.73.01.1001")).toEqual(["71", "71.73", "71.73.01", "71.73.01.1001"]);
    expect(jalurKode("")).toEqual([]);
    expect([indukKode("71.73"), indukKode("71"), indukKode("")]).toEqual(["71", "", ""]);
    expect([tingkatKode(""), tingkatKode("71"), tingkatKode("71.73.01.1001")]).toEqual([0, 1, 4]);
    expect([ruasKode("71"), ruasKode("71.73.01.1001")]).toEqual(["71", "1001"]);
  });
});

describe("jenis wilayah", () => {
  it("dibaca dari angka kodenya", () => {
    const jenis = ["31", "31.01", "31.71", "71.73.01", "71.73.01.1001", "11.01.01.2001", "91.03.01.3007"].map(jenisWilayah);
    expect(jenis).toEqual(["Provinsi", "Kabupaten", "Kota", "Kecamatan", "Kelurahan", "Desa", "Desa adat"]);
  });

  it("mengelompokkan provinsi per pulau dan kabupaten terpisah dari kota", () => {
    const kelompok = (...kode: string[]) => kelompokkanWilayah(kode.map((k) => ({ kode: k }))).map(({ label, isi }) => [label, isi.length]);
    expect(kelompok("11", "21", "31", "53", "64", "71", "82", "96")).toEqual([
      ["Sumatera", 2],
      ["Jawa", 1],
      ["Bali dan Nusa Tenggara", 1],
      ["Kalimantan", 1],
      ["Sulawesi", 1],
      ["Maluku", 1],
      ["Papua", 1],
    ]);
    expect(kelompok("71.01", "71.02", "71.71")).toEqual([["Kabupaten", 2], ["Kota", 1]]);
    expect(kelompok("71.73.01", "71.73.02")).toEqual([[null, 2]]);
    expect(kelompok("41")).toEqual([["Lainnya", 1]]);
  });
});

describe("kata cari", () => {
  it("mengenali kode dengan atau tanpa titik", () => {
    for (const teks of ["71.73", "7173", " 71 73 "]) expect(uraiCari(teks)).toEqual({ jenis: "kode", digit: "7173" });
    expect(uraiCari("7.")).toEqual({ jenis: "nama", kata: "7." });
    expect(uraiCari("19 Nopember")).toEqual({ jenis: "nama", kata: "19 nopember" });
  });

  it("melepas sebutan yang tidak ada di nama resminya", () => {
    const kata = ["Kab. Serang", "kec  Menteng", "Kel. Pinaras", "provinsi Banten", "Kota Serang", "Kelapa Dua", "Desa A"].map((teks) => uraiCari(teks));
    expect(kata.map((k) => k.jenis === "nama" && k.kata)).toEqual(["kabupaten serang", "menteng", "pinaras", "banten", "kota serang", "kelapa dua", "desa a"]);
  });

  it("memotong bagian yang cocok tanpa mengubah hurufnya", () => {
    expect(potongCocok("Kota Serang", "serang")).toEqual(["Kota ", "Serang", ""]);
    expect(potongCocok("Kota Serang", "")).toEqual(["Kota Serang", "", ""]);
    expect(potongCocok("Kota Serang", "x")).toEqual(["Kota Serang", "", ""]);
  });
});
