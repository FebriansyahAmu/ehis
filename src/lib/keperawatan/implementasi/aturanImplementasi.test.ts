// Uji aturan murni Implementasi Keperawatan (dipakai bersama form & Service).

import { describe, it, expect } from "vitest";
import { galatWaktu, shiftDariJam, sifatBawaan, validasiItem } from "./aturanImplementasi";

describe("validasiItem", () => {
  it("dilakukan tanpa respon → galat respon", () => {
    expect(validasiItem({ kategori: "Observasi", tindakan: "Monitor TTV", status: "Dilakukan", respon: "" }).respon).toBeTruthy();
  });

  it("dilakukan dengan respon → sah", () => {
    expect(validasiItem({ kategori: "Observasi", tindakan: "Monitor TTV", status: "Dilakukan", respon: "TD 120/80" })).toEqual({});
  });

  it("ditunda/tidak dilakukan wajib alasan, respon tidak wajib", () => {
    const g = validasiItem({ kategori: "Terapeutik", tindakan: "Mobilisasi", status: "Ditunda" });
    expect(g.alasan).toBeTruthy();
    expect(g.respon).toBeUndefined();
    expect(validasiItem({ kategori: "Terapeutik", tindakan: "Mobilisasi", status: "Tidak_Dilakukan", alasan: "Pasien_Menolak" })).toEqual({});
  });

  it("alasan Lainnya wajib keterangan", () => {
    expect(validasiItem({ kategori: "Edukasi", tindakan: "Edukasi diet", status: "Tidak_Dilakukan", alasan: "Lainnya" }).alasanCatatan).toBeTruthy();
  });

  it("delegasi wajib pemberi instruksi; kolaborasi tidak", () => {
    const base = { kategori: "Kolaborasi" as const, tindakan: "Pemberian analgetik", status: "Dilakukan" as const, respon: "Nyeri turun" };
    expect(validasiItem({ ...base, sifat: "Delegasi" }).pemberiInstruksi).toBeTruthy();
    expect(validasiItem({ ...base, sifat: "Kolaborasi" })).toEqual({});
  });

  it("tindakan kosong ditolak", () => {
    expect(validasiItem({ kategori: "Observasi", tindakan: "  ", status: "Dilakukan", respon: "ok ok" }).tindakan).toBeTruthy();
  });
});

describe("galatWaktu", () => {
  const now = new Date("2026-12-20T08:00:00Z");
  it("masa depan di luar toleransi ditolak", () => {
    expect(galatWaktu(new Date("2026-12-20T08:10:00Z"), now)).toBeTruthy();
    expect(galatWaktu(new Date("2026-12-20T08:03:00Z"), now)).toBeNull();
  });
  it("sebelum kunjungan dimulai ditolak", () => {
    expect(galatWaktu(new Date("2026-12-19T23:00:00Z"), now, new Date("2026-12-20T01:00:00Z"))).toBeTruthy();
  });
});

describe("shift & sifat bawaan", () => {
  it("batas shift", () => {
    expect(shiftDariJam(6)).toBe("Pagi");
    expect(shiftDariJam(13)).toBe("Pagi");
    expect(shiftDariJam(14)).toBe("Siang");
    expect(shiftDariJam(21)).toBe("Malam");
    expect(shiftDariJam(2)).toBe("Malam");
  });
  it("kolaborasi → sifat kolaborasi", () => {
    expect(sifatBawaan("Kolaborasi")).toBe("Kolaborasi");
    expect(sifatBawaan("Edukasi")).toBe("Mandiri");
  });
});
