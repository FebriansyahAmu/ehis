import { describe, expect, it } from "vitest";
import { saranParameter } from "./saranParameter";

const nama = (obat: string) => saranParameter(obat).map((p) => p.nama);

describe("saranParameter", () => {
  it("mengenali ejaan lain dari zat yang sama", () => {
    expect(nama("Captopril 25 mg")).toEqual(nama("Kaptopril 25 mg tablet"));
    expect(nama("Vancomycin 500 mg inj")).toContain("Kadar vankomisin");
    expect(nama("Furosemide 40 mg")).toContain("Kalium");
  });

  it("mengenali nama dua kata", () => expect(nama("Kalium Klorida 7,46% 25 ml")).toEqual(["Kalium"]));

  it("tidak menebak obat yang tidak dikenal", () => {
    expect(saranParameter("Parasetamol 500 mg")).toEqual([]);
    expect(saranParameter("Kalium Diklofenak 50 mg")).toEqual([]);
  });
});
