import { describe, expect, it } from "vitest";
import { angkaHasil, normalAngka, rentangHasil } from "./angkaHasil";

describe("membaca hasil", () => {
  it("mengubah koma desimal menjadi titik, teks lain dibiarkan", () => {
    expect(normalAngka(" 6,5 ")).toBe("6.5");
    expect(normalAngka(">6,5")).toBe(">6.5");
    expect(normalAngka("0,5-1,5")).toBe("0.5-1.5");
    expect(normalAngka("Kuning, jernih")).toBe("Kuning, jernih");
    expect(normalAngka(undefined)).toBeUndefined();
  });

  it("angka pasti hanya untuk satu angka", () => {
    expect(angkaHasil("6,5")).toBe(6.5);
    expect(angkaHasil(">500")).toBeNull();
    expect(angkaHasil("5-10")).toBeNull();
  });

  it("membaca batas alat, rentang, dan satuan yang ikut diketik", () => {
    expect(rentangHasil(">500")).toEqual({ min: 500, max: Infinity, batas: "lebih" });
    expect(rentangHasil("≥ 500")).toEqual({ min: 500, max: Infinity, batas: "lebih" });
    expect(rentangHasil("< 0,01")).toEqual({ min: 0, max: 0.01, batas: "kurang" });
    expect(rentangHasil("5-10")).toEqual({ min: 5, max: 10, batas: null });
    expect(rentangHasil("5 - 10 /LPB")).toEqual({ min: 5, max: 10, batas: null });
    expect(rentangHasil("700 mg/dL")).toEqual({ min: 700, max: 700, batas: null });
    expect(rentangHasil("700mg/dL")).toEqual({ min: 700, max: 700, batas: null });
    expect(rentangHasil("-3")).toEqual({ min: -3, max: -3, batas: null });
    expect(rentangHasil("HI")).toEqual({ min: Infinity, max: Infinity, batas: "lebih" });
    expect(rentangHasil("Lo")).toEqual({ min: -Infinity, max: -Infinity, batas: "kurang" });
  });

  it("keterangan di belakang angka tidak menghilangkan nilainya", () => {
    const teks = ["6.8, hemolisis", "6,8 - ulang", "6.8- ulang", "6.8 !", "6.8*", "6.8.", "6.8 (duplo)", "6.8/hemolisis", "6.8 , ulang", "6.8 H"];
    for (const isi of teks) expect(rentangHasil(isi)).toEqual({ min: 6.8, max: 6.8, batas: null });
    expect(rentangHasil("7.")).toEqual({ min: 7, max: 7, batas: null });
    expect(rentangHasil(">500, ulang")).toEqual({ min: 500, max: Infinity, batas: "lebih" });
  });

  it("tidak menganggap hasil kualitatif sebagai angka", () => {
    for (const teks of ["+2", "2+", "2 +", "1/320", "1:320", "1 : 80", "1 / 320", "10^5", "12-12-2026", "7.2.1", "6.8 5.9", "Positif", "", "10-5", ">5-10"]) expect(rentangHasil(teks)).toBeNull();
  });
});
