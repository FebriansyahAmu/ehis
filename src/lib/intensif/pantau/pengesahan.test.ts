import { describe, expect, it } from "vitest";
import { keadaanPengesahan, pengesahanTerakhir, perluDisahkan, type Disahkan } from "./pengesahan";

const jam = (pukul: string) => new Date(`2027-01-02T${pukul}:00Z`);
const sah = (pukul: string, perubahan: string, tanggal = "2027-01-01"): Disahkan => ({
  tanggal, perubahanAt: jam(perubahan), createdAt: jam(pukul), dokter: `dr. ${pukul}`, ruanganNama: "ICU",
});

describe("keadaan pengesahan", () => {
  it("lembar yang masih berjalan belum bisa disahkan, walaupun sudah berisi", () => {
    expect(keadaanPengesahan({ perubahanAt: jam("06:00"), disahkan: null, lengkap: false })).toBe("Berjalan");
  });

  it("lembar tanpa pengukuran tidak ditagih", () => {
    expect(keadaanPengesahan({ perubahanAt: null, disahkan: null, lengkap: true })).toBe("Kosong");
  });

  it("isi yang dikoreksi sesudah disahkan perlu disahkan lagi", () => {
    const disahkan = sah("08:00", "06:30");
    expect(keadaanPengesahan({ perubahanAt: jam("06:30"), disahkan, lengkap: true })).toBe("Sah");
    expect(keadaanPengesahan({ perubahanAt: jam("06:31"), disahkan, lengkap: true })).toBe("Berubah");
    expect(keadaanPengesahan({ perubahanAt: jam("06:30"), disahkan: null, lengkap: true })).toBe("Belum");
  });

  it("yang perlu dokter hanya yang belum atau berubah", () => {
    expect((["Berjalan", "Kosong", "Belum", "Berubah", "Sah"] as const).filter(perluDisahkan)).toEqual(["Belum", "Berubah"]);
  });

  it("yang dipakai pengesahan terbaru pada tanggal itu", () => {
    const daftar = [sah("08:00", "06:30"), sah("11:00", "10:00"), sah("12:00", "11:30", "2027-01-02")];
    expect(pengesahanTerakhir(daftar, "2027-01-01")?.dokter).toBe("dr. 11:00");
    expect(pengesahanTerakhir(daftar, "2026-12-31")).toBeNull();
  });
});
