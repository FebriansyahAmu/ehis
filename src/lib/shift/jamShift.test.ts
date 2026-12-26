import { describe, expect, it } from "vitest";
import {
  ATURAN_BAWAAN, aturanDari, dinasPada, galatAturan, geserJam, lamaShift, lengkapiSelesai, rentangDinas, shiftPada,
} from "./jamShift";

const RS_LAIN = { Pagi: "07:30", Siang: "14:00", Malam: "21:00" } as const;

describe("shift dari jam", () => {
  it("batasnya mengikuti jam mulai, menit terakhir masih milik shift sebelumnya", () => {
    expect(["06:59", "07:00", "14:59", "15:00", "21:59", "22:00", "02:00"].map((j) => shiftPada(ATURAN_BAWAAN, j)))
      .toEqual(["Malam", "Pagi", "Pagi", "Siang", "Siang", "Malam", "Malam"]);
    expect(["07:29", "07:30", "13:59", "14:00", "20:59", "21:00"].map((j) => shiftPada(RS_LAIN, j)))
      .toEqual(["Malam", "Pagi", "Pagi", "Siang", "Siang", "Malam"]);
  });

  it("dini hari milik tanggal dinas kemarin, juga di pergantian tahun", () => {
    expect(dinasPada(ATURAN_BAWAAN, "2027-01-01T03:15")).toEqual({ tanggal: "2026-12-31", shift: "Malam" });
    expect(rentangDinas(ATURAN_BAWAAN, { tanggal: "2026-12-31", shift: "Malam" }))
      .toEqual({ mulai: "2026-12-31T22:00", akhir: "2027-01-01T07:00" });
    expect(rentangDinas(RS_LAIN, { tanggal: "2026-12-31", shift: "Siang" }))
      .toEqual({ mulai: "2026-12-31T14:00", akhir: "2026-12-31T21:00" });
  });

  it("lama ketiga shift selalu genap 24 jam", () => {
    for (const aturan of [ATURAN_BAWAAN, RS_LAIN]) {
      expect(lamaShift(aturan, "Pagi") + lamaShift(aturan, "Siang") + lamaShift(aturan, "Malam")).toBe(1440);
    }
    expect(lamaShift(ATURAN_BAWAAN, "Malam")).toBe(540);
  });
});

describe("aturan dari Profil RS", () => {
  it("jam selesai diturunkan dari shift berikutnya, jadi tidak ada celah", () => {
    expect(lengkapiSelesai(RS_LAIN)).toEqual({
      Pagi: { mulai: "07:30", selesai: "13:59" },
      Siang: { mulai: "14:00", selesai: "20:59" },
      Malam: { mulai: "21:00", selesai: "07:29" },
    });
    expect(geserJam("00:00", -1)).toBe("23:59");
  });

  it("menolak urutan terbalik, jam kosong, dan shift yang terlalu pendek", () => {
    expect(galatAturan(ATURAN_BAWAAN)).toEqual({});
    expect(galatAturan({ ...ATURAN_BAWAAN, Malam: "14:00" })).toHaveProperty("Malam");
    expect(galatAturan({ ...ATURAN_BAWAAN, Siang: "" })).toEqual({ Siang: "Isi jam mulai" });
    expect(galatAturan({ ...ATURAN_BAWAAN, Siang: "09:00" })).toHaveProperty("Pagi");
    expect(galatAturan({ ...ATURAN_BAWAAN, Pagi: "03:00" })).toHaveProperty("Pagi");
    expect(galatAturan({ Pagi: "10:00", Siang: "16:00", Malam: "22:00" })).toEqual({ Pagi: "Paling akhir 09:00" });
    expect(galatAturan({ Pagi: "05:00", Siang: "10:00", Malam: "15:00" })).toEqual({ Malam: "Paling awal 16:00" });
  });

  it("profil yang kosong atau rusak memakai jam bawaan", () => {
    expect(aturanDari(null)).toBe(ATURAN_BAWAAN);
    expect(aturanDari({ Pagi: { mulai: "07:00" } })).toBe(ATURAN_BAWAAN);
    expect(aturanDari(lengkapiSelesai(RS_LAIN))).toEqual(RS_LAIN);
  });
});
