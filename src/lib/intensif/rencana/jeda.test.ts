import { describe, expect, it } from "vitest";
import { jedaBerlaku, jedaLebihSering, tulisJeda } from "./jeda";

describe("jeda pengukuran", () => {
  it.each([
    ["ICU", null, null, 60, "Ruangan"],
    ["HCU", null, null, 120, "Ruangan"],
    ["ICU", 120, null, 120, "Dokter"],
    ["ICU", 120, 30, 30, "Perawat"],
    ["HCU", null, 60, 60, "Perawat"],
    ["ICU", null, 60, 60, "Ruangan"],
  ] as const)("%s, dokter %s, perawat %s: tiap %i menit menurut %s", (jenis, jedaMenit, jedaPerawatMenit, menit, asal) => {
    expect(jedaBerlaku(jenis, { jedaMenit, jedaPerawatMenit })).toEqual({ jedaMenit: menit, asal });
  });

  it("perawat hanya ditawari jeda yang lebih sering", () => {
    expect(jedaLebihSering(60)).toEqual([15, 30]);
    expect(jedaLebihSering(15)).toEqual([]);
  });

  it("ditulis dalam jam bila bulat", () => {
    expect([15, 60, 240].map(tulisJeda)).toEqual(["15 menit", "1 jam", "4 jam"]);
  });
});
