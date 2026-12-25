import { describe, expect, it } from "vitest";
import { pasangSep, type FormSep } from "./updateSepTypes";

const SEP: FormSep = {
  noSep: "0301R0010000001",
  naikKelas: false,
  klsRawatNaik: "",
  pembiayaan: "",
  penanggungJawab: "",
  diagAwal: { code: "I10", name: "Hipertensi" },
  poliEksekutif: false,
  dpjpLayan: "31661",
  noTelp: "081200000000",
  catatan: "",
  cob: false,
  katarak: false,
};

const isian = (perubahan: Partial<FormSep>) => ({ dasar: SEP, isian: { ...SEP, ...perubahan } });

describe("pasangSep", () => {
  it("memasang perubahan di atas data terbaru dari SEP yang sama", () => {
    expect(pasangSep(isian({ catatan: "Kontrol" }), { ...SEP, noTelp: "081299999999" })).toEqual({
      ...SEP, noTelp: "081299999999", catatan: "Kontrol",
    });
  });

  it("isian naik kelas ikut sebagai satu kelompok", () => {
    const terbaru = { ...SEP, naikKelas: true, klsRawatNaik: "2", pembiayaan: "3", penanggungJawab: "Asuransi" };
    const hasil = pasangSep(isian({ naikKelas: true, klsRawatNaik: "3" }), terbaru);
    expect(hasil).toMatchObject({ naikKelas: true, klsRawatNaik: "3", pembiayaan: "", penanggungJawab: "" });
  });

  it("perubahan untuk SEP lama tidak dipasang ke SEP pengganti", () => {
    const pengganti = { ...SEP, noSep: "0301R0010000002", diagAwal: { code: "E11", name: "Diabetes" } };
    expect(pasangSep(isian({ catatan: "Untuk SEP lama" }), pengganti)).toEqual(pengganti);
  });
});
