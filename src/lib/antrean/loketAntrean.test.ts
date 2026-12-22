import { describe, expect, it } from "vitest";
import { adaLoket, cariLoket, formatNomor, hurufKosong, rapikanHuruf, type KelompokPasien, type PosConfig } from "./loketAntrean";

const pos = (kode: string, huruf: string, pasienBaru: KelompokPasien[], tutup = ""): PosConfig => ({
  kode,
  nama: kode,
  poli: [],
  pasienBaru,
  loket: [...huruf].map((h, i) => ({
    kode: `${kode}-0${i + 1}`,
    nama: `Loket ${h}`,
    huruf: h,
    tutup: tutup.includes(h),
  })),
});

describe("nomor struk", () => {
  it("dua angka, tidak terpotong sesudah 99", () => {
    expect([formatNomor("A", 1), formatNomor("B", 12), formatNomor("JAN", 103)]).toEqual(["A-01", "B-12", "JAN-103"]);
  });

  it("huruf baru mengisi yang kosong, lalu AA sesudah Z", () => {
    expect(hurufKosong([])).toBe("A");
    expect(hurufKosong(["A", "C"])).toBe("B");
    const abjad = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    expect(hurufKosong(abjad)).toBe("AA");
    expect(hurufKosong([...abjad, "AA"])).toBe("AB");
  });

  it("ketikan huruf dirapikan", () => {
    expect([rapikanHuruf("a"), rapikanHuruf("1b-c d"), rapikanHuruf("9")]).toEqual(["A", "BC", ""]);
  });
});

describe("loket", () => {
  const daftar = [pos("RJ", "ABC", ["Umum"], "A"), pos("BPJS", "DE", ["BPJS"], "DE"), pos("PRI", "F", ["Prioritas"])];

  it("kelompok yang semua loketnya tutup tidak punya loket", () => {
    expect([adaLoket(daftar), adaLoket(daftar, "BPJS"), adaLoket(daftar, "Prioritas")]).toEqual([true, false, true]);
  });

  it("loket yang sudah dihapus tidak ditemukan", () => {
    expect(cariLoket(daftar, { pos: "RJ", loket: "RJ-02" })?.loket.huruf).toBe("B");
    expect(cariLoket(daftar, { pos: "RJ", loket: "RJ-09" })).toBeNull();
    expect(cariLoket(daftar, undefined)).toBeNull();
  });
});
