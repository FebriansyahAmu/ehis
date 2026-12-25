import { describe, expect, it } from "vitest";
import { dasarIwl, iwlHarian, perShift, tulisIwl } from "./ioShared";

const ukur = (tanggal: string, suhu: number, beratBadan?: number) => ({ tanggal, vitalSigns: { suhu, beratBadan } });

describe("dasar IWL", () => {
  const riwayat = [ukur("2026-12-26", 38.5), ukur("2026-12-25", 36.8, 62), ukur("2026-12-24", 39), ukur("2026-12-23", 37, 60)];

  it("memakai berat terakhir yang pernah diukur dan suhu terakhir sampai hari itu", () => {
    expect(dasarIwl(riwayat, "2026-12-26")).toEqual({ beratBadan: 62, suhu: 38.5 });
    expect(dasarIwl(riwayat, "2026-12-24")).toEqual({ beratBadan: 60, suhu: 39 });
  });

  it("memakai penimbangan pertama untuk hari sebelum pasien ditimbang", () => {
    expect(dasarIwl(riwayat, "2026-12-22")).toEqual({ beratBadan: 60, suhu: null });
  });

  it("menambah 10% per derajat di atas 37 dan tidak mengurangi di bawahnya", () => {
    expect(iwlHarian({ beratBadan: 60, suhu: 39 })).toBe(720);
    expect(iwlHarian({ beratBadan: 60, suhu: 36 })).toBe(600);
    expect(iwlHarian({ beratBadan: 60, suhu: null })).toBe(600);
  });

  it("berat yang belum diukur berarti belum diketahui, bukan nol", () => {
    const iwl = iwlHarian(dasarIwl([ukur("2026-12-26", 38)], "2026-12-26"));
    expect(iwl).toBeNull();
    expect(perShift(iwl)).toBeNull();
    expect(tulisIwl(iwl)).toBe("belum diketahui");
  });
});
