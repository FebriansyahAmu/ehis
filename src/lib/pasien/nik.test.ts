import { describe, expect, it } from "vitest";
import { infoDariNik } from "./nik";

const KINI = new Date("2026-12-24T03:00:00.000Z");

describe("infoDariNik", () => {
  it.each([
    ["laki-laki", "3500000205840001", { tanggalLahir: "1984-05-02", gender: "L" }],
    ["perempuan, tanggal ditambah 40", "3500005203940001", { tanggalLahir: "1994-03-12", gender: "P" }],
    ["lahir sesudah tahun 2000", "3500000101260001", { tanggalLahir: "2026-01-01", gender: "L" }],
    ["tanggal yang tidak ada", "3500003102840001", null],
    ["tanggal di masa depan", "3500003112260001", null],
    ["belum 16 digit", "350000020584", null],
  ])("%s", (_, nik, hasil) => {
    expect(infoDariNik(nik, KINI)).toEqual(hasil);
  });
});
