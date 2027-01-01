import { describe, expect, it } from "vitest";
import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { kolomLembar, rentangLembar, susunJam } from "./lembar";

const HARI = { mulaiAt: "2027-01-01T00:00:00.000Z", akhirAt: "2027-01-02T00:00:00.000Z" };
const pada = (jam: string) => ({ waktuObservasi: `2027-01-01T${jam}:00.000Z` });

describe("lembar 24 jam", () => {
  it("dimulai dari awal shift Pagi, termasuk di pergantian bulan", () => {
    expect(rentangLembar(ATURAN_BAWAAN, "2026-12-31")).toEqual({ mulai: "2026-12-31T07:00", akhir: "2027-01-01T07:00" });
  });

  it("beberapa pengukuran dalam satu jam tetap tampil berurutan", () => {
    const jam = susunJam([pada("03:45"), pada("03:05"), pada("23:59")], HARI);
    expect(jam).toHaveLength(24);
    expect(jam[3].baris).toEqual([pada("03:05"), pada("03:45")]);
    expect(jam[23].baris).toHaveLength(1);
    expect(jam.flatMap((j) => j.baris)).toHaveLength(3);
  });

  it("awal shift yang tidak tepat jam membagi kolom dari menitnya", () => {
    const jam = susunJam([pada("07:20"), pada("07:40")], { mulaiAt: "2027-01-01T00:30:00.000Z", akhirAt: "2027-01-02T00:30:00.000Z" });
    expect(jam[6].baris).toEqual([pada("07:20")]);
    expect(jam[7].baris).toEqual([pada("07:40")]);
  });

  it("jam kosong tetap punya satu kolom, dan yang sebelum masuk ruang intensif ditandai", () => {
    const satu = (jam: string) => ({ id: jam, ...pada(jam) });
    const jam = susunJam([satu("02:10"), satu("02:50"), satu("05:00")], HARI);
    const kolom = kolomLembar(jam, "2027-01-01T02:30:00.000Z");
    expect(kolom).toHaveLength(25);
    expect(kolom.filter(({ baris }) => baris).map(({ kunci, awalJam, sebelumMasuk }) => [kunci, awalJam, sebelumMasuk])).toEqual([
      ["02:10", true, true], ["02:50", false, false], ["05:00", true, false],
    ]);
    expect(kolom.filter(({ sebelumMasuk }) => sebelumMasuk)).toHaveLength(3);
    expect(kolomLembar(jam, null).some(({ sebelumMasuk }) => sebelumMasuk)).toBe(false);
  });
});
