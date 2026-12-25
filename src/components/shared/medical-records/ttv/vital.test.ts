import { describe, expect, it } from "vitest";
import type { IGDVitalSigns } from "@/lib/data";
import { bacaanVital } from "./bacaanVital";
import { belumDiisi, isianBaru, pengukuranDariIsian, type IsianVital } from "./isianVital";

const NORMAL: IGDVitalSigns = {
  tdSistolik: 120, tdDiastolik: 80, nadi: 80, respirasi: 16, suhu: 36.6, spo2: 98, gcsEye: 4, gcsVerbal: 5, gcsMotor: 6, skalaNyeri: 0,
};

const tingkat = (vital: IGDVitalSigns | null) => Object.fromEntries(bacaanVital(vital).map((b) => [b.kunci, b.tingkat]));

describe("bacaan tanda vital", () => {
  it("pasien yang belum diukur tampil kosong, bukan nol yang kritis", () => {
    const bacaan = bacaanVital(null);
    expect(new Set(bacaan.map((b) => b.nilai))).toEqual(new Set(["—"]));
    expect(new Set(bacaan.map((b) => b.tingkat))).toEqual(new Set(["kosong"]));
  });

  it("menandai nilai di luar batas", () => {
    expect(new Set(Object.values(tingkat(NORMAL)))).toEqual(new Set(["normal"]));
    expect(tingkat({ ...NORMAL, tdSistolik: 79, nadi: 105, spo2: 94, suhu: 39.6, gcsEye: 1, gcsVerbal: 1, skalaNyeri: 4 })).toEqual({
      td: "kritis", nadi: "waspada", rr: "normal", spo2: "waspada", suhu: "kritis", gcs: "kritis", nyeri: "waspada",
    });
  });
});

const TERISI: IsianVital = {
  tdS: "120", tdD: "80", nadi: "80", rr: "16", suhu: "36.6", spo2: "98", gcsE: "4", gcsV: "5", gcsM: "6", nyeri: "0",
  kesadaran: "Compos_Mentis", bb: "", tb: "",
};

describe("isian tanda vital", () => {
  it("mulai kosong bila belum pernah diukur dan tidak bisa disimpan", () => {
    const isian = isianBaru([]);
    expect(new Set(Object.values(isian))).toEqual(new Set([""]));
    expect(pengukuranDariIsian(isian)).toBeNull();
  });

  it("tidak menyalin hasil lama kecuali berat dan tinggi badan terakhir yang pernah diukur", () => {
    const isian = isianBaru([NORMAL, { ...NORMAL, beratBadan: 61.5 }, { ...NORMAL, beratBadan: 60, tinggiBadan: 165 }]);
    const { bb, tb, ...lainnya } = isian;
    expect([bb, tb]).toEqual(["61.5", "165"]);
    expect(new Set(Object.values(lainnya))).toEqual(new Set([""]));
  });

  it("menyebut isian wajib yang kosong, termasuk skala nyeri dan kesadaran", () => {
    expect(belumDiisi(TERISI)).toEqual([]);
    expect(belumDiisi({ ...TERISI, nadi: " ", nyeri: "", kesadaran: "" })).toEqual(["Nadi", "Skala nyeri", "Tingkat kesadaran"]);
  });

  it("nyeri 0 tetap nilai yang sah", () => {
    expect(pengukuranDariIsian(TERISI)).toEqual({
      statusKesadaran: "Compos_Mentis",
      vitalSigns: { ...NORMAL, beratBadan: undefined, tinggiBadan: undefined },
    });
  });
});
