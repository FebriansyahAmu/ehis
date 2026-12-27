import { describe, expect, it } from "vitest";
import {
  barisPeriode, hariPertama, periodeTerakhirBerisi, susunPerubahan, titikPerubahan, type PerubahanHarian,
} from "./perubahan";

const HARI_INI = "2027-01-15";

const HARIAN: PerubahanHarian[] = [
  { sumber: "obat", hari: "2026-12-01", baru: 2, diubah: 0, dihapus: 0, contoh: ["Amoksisilin", "Parasetamol"] },
  { sumber: "obat", hari: "2026-12-30", baru: 0, diubah: 3, dihapus: 1, contoh: ["Parasetamol", "Ketorolak", "Seftriakson"] },
  { sumber: "dokter", hari: "2026-12-30", baru: 1, diubah: 0, dihapus: 0, contoh: ["Dewi"] },
  { sumber: "dokter", hari: "2025-01-31", baru: 9, diubah: 0, dihapus: 0, contoh: [] },
];

describe("riwayat perubahan", () => {
  const hasil = susunPerubahan(HARIAN, HARI_INI);

  it("memuat 12 bulan dan 30 hari yang berakhir hari ini, juga saat tahun berganti", () => {
    expect(hariPertama(HARI_INI)).toBe("2026-02-01");
    expect(hasil.bulanan.periode).toHaveLength(12);
    expect(hasil.bulanan.periode[0]).toBe("2026-02");
    expect(hasil.bulanan.periode.at(-1)).toBe("2027-01");
    expect(hasil.harian.periode).toHaveLength(30);
    expect(hasil.harian.periode[0]).toBe("2026-12-17");
    expect(hasil.harian.periode.at(-1)).toBe(HARI_INI);
  });

  it("menjumlahkan hari ke bulannya dan mendahulukan nama yang terbaru", () => {
    expect(barisPeriode(hasil.bulanan, "2026-12")).toEqual([
      { sumber: "obat", periode: "2026-12", baru: 2, diubah: 3, dihapus: 1, contoh: ["Parasetamol", "Ketorolak", "Seftriakson"] },
      { sumber: "dokter", periode: "2026-12", baru: 1, diubah: 0, dihapus: 0, contoh: ["Dewi"] },
    ]);
  });

  it("tidak memasukkan data di luar rentangnya", () => {
    expect(hasil.bulanan.baris.some(({ periode }) => periode.startsWith("2025"))).toBe(false);
    expect(hasil.harian.baris.some(({ periode }) => periode === "2026-12-01")).toBe(false);
  });

  it("memberi titik untuk tiap periode dan memilih periode terakhir yang berisi", () => {
    const titik = titikPerubahan(hasil.bulanan);
    expect(titik).toHaveLength(12);
    expect(titik.at(-2)).toEqual({ periode: "2026-12", baru: 3, diubah: 3, dihapus: 1, total: 7 });
    expect(periodeTerakhirBerisi(titik)).toBe("2026-12");
    expect(periodeTerakhirBerisi(titikPerubahan(susunPerubahan([], HARI_INI).harian))).toBe(HARI_INI);
  });
});
