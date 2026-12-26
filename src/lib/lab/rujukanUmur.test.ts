import { describe, expect, it } from "vitest";
import { hitungUmur } from "@/lib/pasien/usia";
import type { LabRujukanDTO } from "@/lib/schemas/master/labTest";
import { RujukanRowInput } from "@/lib/schemas/master/labTest";
import { adaRujukan, galatRujukan, pilihRujukan, TANPA_RUJUKAN_UMUR } from "./rujukanUmur";

const HARI_INI = "2026-12-26";
const DEWASA: LabRujukanDTO[] = [
  { gender: "L", low: 13, high: 17 },
  { gender: "P", low: 12, high: 15 },
];
const LENGKAP: LabRujukanDTO[] = [
  { gender: "LP", usiaMin: 0, usiaMax: 11, satuanUsia: "bulan", low: 10, high: 14 },
  { gender: "LP", usiaMin: 0, usiaMax: 28, satuanUsia: "hari", low: 14, high: 22 },
  { gender: "LP", usiaMin: 1, usiaMax: 17, low: 11, high: 15 },
  { gender: "L", usiaMin: 18, low: 13, high: 17 },
  { gender: "P", usiaMin: 18, low: 12, high: 15 },
];

const pilih = (rujukan: LabRujukanDTO[], lahir: string | null, gender: "L" | "P" = "L") => {
  const hasil = pilihRujukan(rujukan, { gender, umur: hitungUmur(lahir, HARI_INI) });
  return hasil && [hasil.rujukan.low, hasil.rujukan.high, hasil.dewasa];
};

describe("umur pasien", () => {
  it("menghitung tahun, bulan, dan hari yang sudah genap", () => {
    expect(hitungUmur("2026-12-20", HARI_INI)).toEqual({ tahun: 0, bulan: 0, hari: 6 });
    expect(hitungUmur("2026-01-27", HARI_INI)).toEqual({ tahun: 0, bulan: 10, hari: 333 });
    expect(hitungUmur("2024-12-26T00:00:00.000Z", HARI_INI)).toEqual({ tahun: 2, bulan: 24, hari: 730 });
    expect(hitungUmur("2024-12-27", HARI_INI)?.tahun).toBe(1);
  });

  it("kosong bila tanggal lahir belum diisi, nol bila tanggalnya di depan", () => {
    expect(hitungUmur(null, HARI_INI)).toBeNull();
    expect(hitungUmur("2027-05-01", HARI_INI)).toEqual({ tahun: 0, bulan: 0, hari: 0 });
  });
});

describe("rujukan menurut umur", () => {
  it("memilih rentang umur yang paling sempit", () => {
    expect(pilih(LENGKAP, "2026-12-20")).toEqual([14, 22, false]);
    expect(pilih(LENGKAP, "2026-11-20")).toEqual([10, 14, false]);
    expect(pilih(LENGKAP, "2020-01-01")).toEqual([11, 15, false]);
    expect(pilih(LENGKAP, "1990-01-01")).toEqual([13, 17, false]);
    expect(pilih(LENGKAP, "1990-01-01", "P")).toEqual([12, 15, false]);
  });

  it("baris bayi mengalahkan baris semua umur yang lebih cocok kelaminnya", () => {
    expect(pilih([{ gender: "L", low: 13, high: 17 }, LENGKAP[1]], "2026-12-20")).toEqual([14, 22, false]);
  });

  it("anak yang hanya punya rujukan tanpa umur ditandai memakai rujukan dewasa", () => {
    expect(pilih(DEWASA, "2020-01-01", "P")).toEqual([12, 15, true]);
    expect(pilih(DEWASA, "1990-01-01", "P")).toEqual([12, 15, false]);
  });

  it("umur yang tidak diketahui dinilai sebagai dewasa dan ditandai", () => {
    expect(pilih(LENGKAP, null)).toEqual([13, 17, true]);
    expect(pilih(DEWASA, null)).toEqual([13, 17, true]);
  });

  it("tidak meminjam rujukan umur lain atau jenis kelamin lain", () => {
    expect(pilih([{ gender: "LP", usiaMin: 18, low: 1, high: 2 }], "2020-01-01")).toBeNull();
    expect(pilih([{ gender: "P", low: 1, high: 2 }], "1990-01-01", "L")).toBeNull();
    expect(adaRujukan(TANPA_RUJUKAN_UMUR)).toBe(false);
    expect(adaRujukan("13 – 17 (dewasa)")).toBe(true);
  });
});

describe("isian rentang rujukan", () => {
  it("menolak batas yang terbalik", () => {
    expect(galatRujukan({ low: 11, high: 15, criticalLow: 7, criticalHigh: 20, usiaMin: 1, usiaMax: 17 })).toBeNull();
    expect(galatRujukan({ low: 0, high: 0 })).toBeNull();
    expect(galatRujukan({ low: 15, high: 11 })).toMatch(/Batas bawah/);
    expect(galatRujukan({ low: 11, high: 15, usiaMin: 5, usiaMax: 2 })).toMatch(/Umur awal/);
    expect(galatRujukan({ low: 11, high: 15, criticalLow: 12 })).toMatch(/kritis bawah/);
    expect(galatRujukan({ low: 11, high: 15, criticalHigh: 14 })).toMatch(/kritis atas/);
  });

  it("menolak isian yang kosong atau bukan angka", () => {
    expect(galatRujukan({ low: NaN, high: 15 })).toMatch(/Isi batas/);
    expect(galatRujukan({ low: 11, high: NaN })).toMatch(/Isi batas/);
    expect(galatRujukan({ low: 11, high: 15, criticalHigh: NaN })).toMatch(/kritis diisi angka/);
    expect(galatRujukan({ low: 11, high: 15, usiaMin: NaN })).toMatch(/bilangan bulat/);
    expect(galatRujukan({ low: 11, high: 15, usiaMax: 1.5 })).toMatch(/bilangan bulat/);
  });

  it("server memakai aturan yang sama dan menyimpan satuan umur", () => {
    const baris = { gender: "LP", usiaMin: 0, usiaMax: 28, satuanUsia: "hari", low: 14, high: 22, criticalLow: 8 };
    expect(RujukanRowInput.parse({ ...baris, id: "ruj-1" })).toEqual(baris);
    expect(RujukanRowInput.safeParse({ ...baris, low: 30 }).success).toBe(false);
    expect(RujukanRowInput.safeParse({ ...baris, satuanUsia: "minggu" }).success).toBe(false);
  });
});
