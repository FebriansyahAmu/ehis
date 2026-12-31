import { describe, expect, it } from "vitest";
import { pindahHalaman } from "./alamatRekam";

const kunjungan = (unit: "IGD" | "RawatInap", areaRawat: "IGD" | "RawatInap" | "Intensif") => ({ id: "k1", unit, areaRawat });
const HALAMAN = ["RawatInap", "Intensif"] as const;

describe("halaman rekam medis menurut tempat pasien", () => {
  it("mengarahkan pasien ICU yang dibuka dari Rawat Inap", () => {
    expect(pindahHalaman(kunjungan("RawatInap", "Intensif"), "RawatInap", true)).toBe("/ehis-care/intensif/k1");
    expect(pindahHalaman(kunjungan("RawatInap", "RawatInap"), "RawatInap", true)).toBeNull();
  });

  it("tetap membuka di Rawat Inap bila akunnya tidak punya menu Perawatan Intensif", () => {
    expect(pindahHalaman(kunjungan("RawatInap", "Intensif"), "RawatInap", false)).toBeNull();
  });

  it("mengikuti pasien yang keluar dari ICU, juga pasien IGD yang belum diadmisi", () => {
    expect(pindahHalaman(kunjungan("RawatInap", "RawatInap"), "Intensif", true)).toBe("/ehis-care/rawat-inap/k1");
    expect(pindahHalaman(kunjungan("IGD", "RawatInap"), "Intensif", true)).toBe("/ehis-care/rawat-inap/k1");
    expect(pindahHalaman(kunjungan("IGD", "IGD"), "Intensif", true)).toBe("/ehis-care/igd/k1");
    expect(pindahHalaman(kunjungan("IGD", "Intensif"), "Intensif", true)).toBeNull();
  });

  it("tidak pernah saling mengarahkan", () => {
    for (const unit of ["IGD", "RawatInap"] as const) {
      for (const area of ["RawatInap", "Intensif"] as const) {
        const diarahkan = HALAMAN.map((dibukaDi) => pindahHalaman(kunjungan(unit, area), dibukaDi, true)).filter(Boolean);
        expect(diarahkan).toHaveLength(1);
      }
    }
  });
});
