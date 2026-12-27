import { describe, expect, it } from "vitest";
import { tarifDibutuhkan } from "./tarifDibutuhkan";

describe("tarif yang dibutuhkan tiap ruangan", () => {
  it("memakai aturan yang sama dengan tagihan", () => {
    expect(
      tarifDibutuhkan([
        { tipe: "IGD", kelas: null },
        { tipe: "Rawat_Jalan", kelas: null },
        { tipe: "Rawat_Inap", kelas: "Kelas_2" },
        { tipe: "ICU", kelas: null },
      ]),
    ).toEqual({
      tindakan: [["IGD"], ["RAWAT_JALAN"], ["RAWAT_INAP:Kelas_2"], ["ICU"]],
      penunjang: [["IGD"], ["RAWAT_JALAN", "IGD"], ["RAWAT_INAP:Kelas_2"], ["ICU"]],
    });
  });

  it("melewati ruangan yang tidak merawat pasien dan kamar tanpa kelas", () => {
    expect(tarifDibutuhkan([{ tipe: "Farmasi", kelas: null }, { tipe: "Rawat_Inap", kelas: null }])).toEqual({ tindakan: [], penunjang: [] });
  });
});
