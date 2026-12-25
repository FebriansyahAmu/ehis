import { describe, expect, it } from "vitest";
import { angkaHasil } from "./angkaHasil";
import { batasDelta, hitungDelta } from "./deltaCheck";

describe("angkaHasil", () => {
  it("hanya membaca angka utuh", () => {
    expect(angkaHasil(" 5,4 ")).toBe(5.4);
    expect(angkaHasil("-2")).toBe(-2);
    expect(angkaHasil("1/80")).toBeNull();
    expect(angkaHasil("<0.5")).toBeNull();
    expect(angkaHasil("positif")).toBeNull();
    expect(angkaHasil(null)).toBeNull();
  });
});

describe("hitungDelta", () => {
  it("terpicu tepat di batas mutlak dan tidak tertipu pembulatan pecahan", () => {
    expect(hitungDelta(4.2, 3.2, "Kalium (K)", "mEq/L")).toMatchObject({ selisih: 1, naik: true, terpicu: true });
    expect(hitungDelta(4.1, 3.2, "Kalium (K)", "mEq/L").terpicu).toBe(false);
  });

  it("terpicu dari persen perubahan, naik maupun turun", () => {
    expect(hitungDelta(3, 1.5, "Prokalsitonin", "ng/mL").terpicu).toBe(true);
    expect(hitungDelta(100, 200, "Trombosit", "10³/µL")).toMatchObject({ naik: false, persen: 50, terpicu: true });
  });

  it("tidak memakai batas darah untuk pemeriksaan urin yang bernama sama", () => {
    expect(hitungDelta(12, 2, "Leukosit", "/LPB")).toMatchObject({ selisih: 10, terpicu: false, batas: null });
  });

  it("nilai sebelumnya nol tidak menghasilkan persen tak hingga", () => {
    expect(hitungDelta(3, 0, "Ureum", "mg/dL")).toMatchObject({ persen: 0, terpicu: false });
  });

  it("menyebut batasnya", () => {
    expect(batasDelta("Natrium (Na)", "mEq/L")).toBe("berubah 10 mEq/L atau lebih");
    expect(batasDelta("Ureum", "mg/dL")).toBe("berubah 50% atau lebih");
    expect(batasDelta("pH", "")).toBeNull();
  });
});
