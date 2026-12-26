import { describe, expect, it } from "vitest";
import { bacaKreatinin, hitungCrcl, hitungEgfr, kreatininMgdl, nilaiFungsiGinjal, perluSesuaikanDosis, type Kreatinin } from "./fungsiGinjal";

const KINI = new Date("2026-12-26T02:00:00Z");
const PRIA = { usia: 66, gender: "L", kg: 60, cm: 165 };
const kreatinin = (mgdl: number, hariLalu = 0): Kreatinin => ({ mgdl, pada: new Date(KINI.getTime() - hariLalu * 86_400_000).toISOString() });

describe("hitungan fungsi ginjal", () => {
  it.each([
    [1, 50, "L", 92],
    [1, 50, "P", 69],
    [3.2, 66, "L", 21],
  ])("eGFR CKD-EPI 2021 kreatinin %s usia %s %s = %s", (mgdl, usia, gender, egfr) => {
    expect(hitungEgfr(mgdl, usia, gender)).toBe(egfr);
  });

  it("tidak dihitung untuk anak, usia yang tidak diketahui, atau kreatinin yang tidak terbaca", () => {
    expect(hitungEgfr(1, 10, "L")).toBeNull();
    expect(hitungEgfr(1, null, "L")).toBeNull();
    expect(hitungEgfr(null, 50, "L")).toBeNull();
    expect(hitungEgfr(1, 50, "")).toBeNull();
  });

  it("klirens kreatinin Cockcroft-Gault memakai berat badan", () => {
    expect(hitungCrcl(1, { ...PRIA, usia: 40, kg: 72 })).toBe(100);
    expect(hitungCrcl(1, { ...PRIA, usia: 40, kg: 72, gender: "P" })).toBe(85);
    expect(hitungCrcl(1, { ...PRIA, kg: null })).toBeNull();
  });

  it("satuan µmol/L diubah ke mg/dL, satuan lain tidak ditebak", () => {
    expect(kreatininMgdl("1,2", "mg/dL")).toBe(1.2);
    expect(kreatininMgdl("88.4", "µmol/L")).toBeCloseTo(1);
    expect(kreatininMgdl("88.4", "umol/l")).toBeCloseTo(1);
    expect(kreatininMgdl("1.2", "mmol/L")).toBeNull();
    expect(kreatininMgdl("Hemolisis", "mg/dL")).toBeNull();
    expect(kreatininMgdl("HI", "mg/dL")).toBeNull();
  });

  it("hasil di luar jangkauan alat memakai angka batasnya, dan tulisannya dipertahankan", () => {
    expect(bacaKreatinin(">15", "mg/dL", "")).toEqual({ mgdl: 15, pada: "", tulisan: ">15 mg/dL" });
    expect(bacaKreatinin("2-3", "mg/dL", "").mgdl).toBe(3);
    expect(bacaKreatinin("HI", "mg/dL", "")).toEqual({ mgdl: null, pada: "", tulisan: "HI mg/dL" });
    expect(bacaKreatinin("1,2", "mg/dL", "")).toEqual({ mgdl: 1.2, pada: "" });
  });
});

describe("penilaian untuk telaah", () => {
  it("menyebut derajat dan eGFR menurut luas tubuh pasien", () => {
    expect(nilaiFungsiGinjal([kreatinin(3.2)], PRIA, KINI)).toMatchObject({ egfr: 21, derajat: "G4", egfrTubuh: 20, crcl: 19, lama: false, berubah: false });
    expect(nilaiFungsiGinjal([], PRIA, KINI)).toBeNull();
  });

  it("kreatinin yang sedang naik tidak boleh dipakai begitu saja", () => {
    expect(nilaiFungsiGinjal([kreatinin(1.3), kreatinin(1, 2)], PRIA, KINI)?.berubah).toBe(true);
    expect(nilaiFungsiGinjal([kreatinin(1.3), kreatinin(1, 3)], PRIA, KINI)?.berubah).toBe(false);
    expect(nilaiFungsiGinjal([kreatinin(1.5), kreatinin(1, 6)], PRIA, KINI)?.berubah).toBe(true);
    expect(nilaiFungsiGinjal([kreatinin(1.5), kreatinin(1, 30)], PRIA, KINI)?.berubah).toBe(false);
  });

  it("hasil terbaru yang tidak terbaca tidak diganti hasil lama", () => {
    const tidakTerbaca: Kreatinin = { mgdl: null, pada: KINI.toISOString(), tulisan: "HI mg/dL" };
    const nilai = nilaiFungsiGinjal([tidakTerbaca, kreatinin(1, 30)], PRIA, KINI);
    expect(nilai).toMatchObject({ kreatinin: null, tulisan: "HI mg/dL", egfr: null, crcl: null, berubah: false });
    expect(perluSesuaikanDosis(nilai)).toBe(true);
    expect(nilaiFungsiGinjal([kreatinin(1.5), { ...tidakTerbaca, pada: kreatinin(1, 1).pada }, kreatinin(1, 2)], PRIA, KINI)?.berubah).toBe(true);
  });

  it("hasil lebih dari 90 hari ditandai lama", () => {
    expect(nilaiFungsiGinjal([kreatinin(1, 91)], PRIA, KINI)?.lama).toBe(true);
  });

  it("dosis perlu diperiksa di bawah 60, atau bila kreatininnya berubah cepat", () => {
    const muda = { usia: 30, gender: "L", kg: 70, cm: 170 };
    expect(perluSesuaikanDosis(nilaiFungsiGinjal([kreatinin(3.2)], PRIA, KINI))).toBe(true);
    expect(perluSesuaikanDosis(nilaiFungsiGinjal([kreatinin(0.9)], muda, KINI))).toBe(false);
    expect(perluSesuaikanDosis(nilaiFungsiGinjal([kreatinin(1.2), kreatinin(0.8, 1)], muda, KINI))).toBe(true);
    expect(perluSesuaikanDosis(null)).toBe(false);
  });
});
