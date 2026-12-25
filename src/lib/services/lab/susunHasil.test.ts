import { describe, expect, it } from "vitest";
import type { BarisHasil } from "@/lib/lab/aturanHasil";
import { susunHasil } from "./susunHasil";

const kalium: BarisHasil = {
  rowKey: "tes:kalium", labTestId: "tes", labParameterId: "kalium", kode: "K", nama: "Kalium", kategori: "Kimia Klinik",
  satuan: "mmol/L", rujukanStr: "3.5 – 5.1", nilaiMin: 3.5, nilaiMax: 5.1, criticalLow: 2.8, criticalHigh: 6.2,
};
const natrium: BarisHasil = { ...kalium, rowKey: "tes:natrium", labParameterId: "natrium", nama: "Natrium", nilaiMin: 135, nilaiMax: 145, criticalLow: 120, criticalHigh: 160 };
const BARIS = [kalium, natrium];
const LAPORAN = { rowKey: "tes:kalium", metode: "Telepon" as const, konfirmasiOleh: "dr. Sari" };

const susun = (nilaiKalium: string | undefined, laporanKritis = [LAPORAN]) =>
  susunHasil(BARIS, { values: [{ rowKey: "tes:kalium", nilai: nilaiKalium }, { rowKey: "tes:natrium", nilai: "140" }], laporanKritis }, "14.05");

describe("susun hasil di server", () => {
  it("menghitung penanda dari katalog dan merapikan angka", () => {
    const { values, criticalNotifs } = susun("5,4", []);
    expect(values[0]).toMatchObject({ rowKey: "tes:kalium", kodeTes: "K", nilai: "5.4", flag: "H", criticalHigh: 6.2, urutan: 0 });
    expect(values[1]).toMatchObject({ rowKey: "tes:natrium", nilai: "140", flag: "N", urutan: 1 });
    expect(criticalNotifs).toEqual([]);
  });

  it("menolak nilai kritis yang belum dilaporkan", () => {
    expect(() => susun("6,5", [])).toThrow(/Kalium 6\.5 mmol\/L/);
    expect(() => susun("6,5", [{ ...LAPORAN, rowKey: "tes:natrium" }])).toThrow(/harus dilaporkan/);
  });

  it("mencatat laporan dengan nilai dan batas dari server", () => {
    expect(susun("6,5").criticalNotifs).toEqual([{
      testNama: "Kalium", nilai: "6.5 mmol/L", threshold: "> 6.2 mmol/L",
      metode: "Telepon", konfirmasiOleh: "dr. Sari", waktu: "14.05", confirmed: true,
    }]);
  });

  it("membuang laporan untuk nilai yang tidak kritis", () => {
    expect(susun("4").criticalNotifs).toEqual([]);
  });

  it("menolak bila parameternya tidak lagi sama dengan katalog", () => {
    const values = [{ rowKey: "tes:kalium", nilai: "4" }];
    expect(() => susunHasil(BARIS, { values, laporanKritis: [] }, "14.05")).toThrow(/Katalog Lab berubah/);
    expect(() => susunHasil([kalium], { values: [...values, { rowKey: "lama", nilai: "9" }], laporanKritis: [] }, "14.05")).toThrow(/Katalog Lab berubah/);
  });

  it("menolak bila semua hasil kosong", () => {
    expect(() => susunHasil([kalium], { values: [{ rowKey: "tes:kalium" }], laporanKritis: [] }, "14.05")).toThrow(/minimal satu/);
  });
});
