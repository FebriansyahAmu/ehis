import { describe, expect, it } from "vitest";
import { batasDaftar, ketDaftar } from "./batasDaftar";

const kunjungan = (fase: "BelumCheckin" | "DalamPelayanan") => ({ noKunjungan: "RJ/2026/00012", fase });

describe("batas pendaftaran menurut kunjungan yang berjalan", () => {
  it("tanpa kunjungan berjalan semua unit bisa didaftarkan hari ini", () => {
    expect(batasDaftar()).toEqual({ mulaiBesok: false });
    expect(ketDaftar()).toContain("IGD");
  });

  it("booking yang belum check-in tidak menahan IGD dan rawat inap", () => {
    expect(batasDaftar(kunjungan("BelumCheckin"))).toEqual({ mulaiBesok: true });
    expect(ketDaftar(kunjungan("BelumCheckin"))).toContain("belum check-in");
  });

  it("selama kunjungan berjalan hanya rawat jalan hari lain yang terbuka", () => {
    const batas = batasDaftar(kunjungan("DalamPelayanan"));
    expect(batas.mulaiBesok).toBe(true);
    expect(batas.alasanUnitTerkunci).toContain("RJ/2026/00012");
    expect(ketDaftar(kunjungan("DalamPelayanan"))).toContain("RJ/2026/00012");
  });
});
