import { describe, expect, it } from "vitest";
import { galatTandaVital, galatUkuran, kelompokUmur, perluDicek } from "./batas";
import { tanpaUkuran } from "./terkini";

const vital = (isi: object) => ({ ...tanpaUkuran().vitalSigns, ...isi });

describe("kelompok umur", () => {
  it.each([
    ["2026-12-20", "neonatus"],
    ["2026-12-04", "neonatus"],
    ["2026-12-03", "bayi"],
    ["2025-12-31", "anak"],
    ["2009-01-02", "anak"],
    ["2009-01-01", "dewasa"],
  ])("lahir %s", (lahir, kelompok) => {
    expect(kelompokUmur(lahir, "2027-01-01")).toBe(kelompok);
  });

  it("tidak ditebak bila tanggal lahirnya tidak ada", () => {
    expect(kelompokUmur(null, "2027-01-01")).toBeNull();
  });
});

describe("batas nilai yang bisa disimpan", () => {
  it("laju napas 90 wajar pada bayi baru lahir, tetapi salah ketik pada dewasa", () => {
    expect(galatUkuran("respirasi", 90, "neonatus")).toBeNull();
    expect(galatUkuran("respirasi", 90, "dewasa")).toBe("Laju napas untuk dewasa 0 sampai 80");
  });

  it("tekanan darah sangat rendah tetap bisa dicatat", () => {
    expect(galatTandaVital(vital({ tdSistolik: 35, tdDiastolik: 15 }), "dewasa")).toEqual({});
    expect(galatTandaVital(vital({ tdSistolik: 25, tdDiastolik: 12 }), "neonatus")).toEqual({});
  });

  it("umur yang tidak diketahui memakai batas terlebar", () => {
    expect(galatUkuran("respirasi", 150, null)).toBeNull();
    expect(galatUkuran("respirasi", 151, null)).toBe("Laju napas 0 sampai 150");
  });

  it("menolak pecahan pada ukuran bulat dan diastolik yang tidak di bawah sistolik", () => {
    expect(galatUkuran("nadi", 80.5, "dewasa")).toBe("Nadi harus bilangan bulat");
    expect(galatUkuran("suhu", 36.5, "dewasa")).toBeNull();
    expect(galatTandaVital(vital({ tdSistolik: 80, tdDiastolik: 120 }), "dewasa")).toEqual({ tdDiastolik: "Diastolik harus di bawah sistolik" });
    expect(galatTandaVital(vital({ tdDiastolik: 80 }), "dewasa")).toEqual({ tdSistolik: "Isi sistolik" });
  });

  it("nilai yang jarang terjadi hanya ditandai untuk diperiksa ulang", () => {
    expect(perluDicek("nadi", 25, "dewasa")).toBe(true);
    expect(perluDicek("nadi", 170, "neonatus")).toBe(false);
    expect(perluDicek("nadi", 25, null)).toBe(false);
  });
});
