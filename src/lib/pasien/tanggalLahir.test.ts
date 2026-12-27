import { describe, expect, it } from "vitest";
import { keTeksTanggal, uraiTanggalLahir } from "./tanggalLahir";

describe("tanggal lahir", () => {
  it.each(["12/03/1990", "12-3-1990", "12.03.1990", "12031990", "1990-03-12", " 12 03 1990 "])("membaca %s", (teks) => {
    expect(uraiTanggalLahir(teks)).toEqual({ ok: true, ymd: "1990-03-12" });
  });

  it.each([
    ["12/03/90", "4 digit"], ["12 Maret 1990", "tidak dikenali"], ["12/13/1990", "Bulan"], ["31/02/1990", "kalender"],
    ["01/01/1899", "1900"], ["01/01/2999", "masa depan"],
  ])("menolak %s", (teks, pesan) => {
    expect(uraiTanggalLahir(teks)).toMatchObject({ ok: false, pesan: expect.stringContaining(pesan) });
  });

  it("menganggap kosong bukan galat, dan menulis balik dengan format yang sama", () => {
    expect(uraiTanggalLahir("  ")).toBeNull();
    expect(keTeksTanggal("1990-03-12")).toBe("12/03/1990");
    expect(keTeksTanggal("")).toBe("");
  });
});
