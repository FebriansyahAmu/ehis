import { describe, expect, it } from "vitest";
import { areaKelas, areaRawat, belumDiadmisi } from "./areaRawat";

describe("area rawat", () => {
  it.each([
    ["RawatInap", "ICU", "Intensif"],
    ["RawatInap", "Rawat_Inap", "RawatInap"],
    ["RawatInap", null, "RawatInap"],
    ["IGD", "IGD", "IGD"],
    ["IGD", "NICU", "Intensif"],
    ["IGD", "Isolasi", "RawatInap"],
    ["RawatJalan", "ICU", "RawatJalan"],
  ] as const)("kunjungan %s di ruangan %s", (unit, jenis, area) => {
    expect(areaRawat(unit, jenis)).toBe(area);
  });

  it("dari kelas di riwayat mutasi, tanpa kelas berarti kembali ke unitnya", () => {
    expect(areaKelas("IGD", "HCU")).toBe("Intensif");
    expect(areaKelas("IGD", null)).toBe("IGD");
    expect(areaKelas("RawatInap", "Kelas_1")).toBe("RawatInap");
  });

  it("belum diadmisi hanya untuk kunjungan IGD yang sudah menempati ruang rawat", () => {
    expect(belumDiadmisi({ unit: "IGD", areaRawat: "Intensif" })).toBe(true);
    expect(belumDiadmisi({ unit: "IGD", areaRawat: "RawatInap" })).toBe(true);
    expect(belumDiadmisi({ unit: "IGD", areaRawat: "IGD" })).toBe(false);
    expect(belumDiadmisi({ unit: "RawatInap", areaRawat: "Intensif" })).toBe(false);
  });
});
