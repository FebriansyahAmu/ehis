import { describe, expect, it } from "vitest";
import type { LabParameterDTO, LabRujukanDTO, LabTestDTO } from "@/lib/schemas/master/labTest";
import { flagHasil, nilaiKritis, susunBaris, type BarisHasil } from "./aturanHasil";

const parameter = (rujukan: LabRujukanDTO[], ubahan: Partial<LabParameterDTO> = {}): LabParameterDTO => ({
  id: "hb", nama: "Hemoglobin", satuan: "g/dL", tipeHasil: "Numerik", rujukan,
  criticalLow: 7, criticalHigh: 20, urutan: 0, loincCode: null, loincDisplay: null, ...ubahan,
});

const tes = (parameters: LabParameterDTO[]): LabTestDTO => ({
  id: "dl", kode: "DL", nama: "Darah lengkap", kategori: "Hematologi", spesimenSnomed: null,
  status: "Aktif", loincCode: null, loincDisplay: null, parameters,
});

const PESANAN = [{ id: "item-1", labTestId: "dl", kode: "DL-lama", nama: "Darah lengkap", kategori: "Hematologi" }];

const RUJUKAN: LabRujukanDTO[] = [
  { gender: "LP", usiaMax: 12, low: 11, high: 14 },
  { gender: "L", usiaMin: 13, low: 13, high: 17 },
  { gender: "P", usiaMin: 13, low: 12, high: 15 },
];

const kalium: BarisHasil = {
  rowKey: "tes:kalium", kode: "K", nama: "Kalium", kategori: "Kimia Klinik", satuan: "mmol/L",
  rujukanStr: "3.5 – 5.1", nilaiMin: 3.5, nilaiMax: 5.1, criticalLow: 2.8, criticalHigh: 6.2,
};

describe("baris hasil dari katalog", () => {
  const batas = (gender: "L" | "P", usia: number | null) => {
    const [baris] = susunBaris(PESANAN, [tes([parameter(RUJUKAN)])], { gender, usia });
    return [baris.nilaiMin, baris.nilaiMax];
  };

  it("memakai rujukan menurut jenis kelamin dan umur", () => {
    expect(batas("L", 40)).toEqual([13, 17]);
    expect(batas("P", 40)).toEqual([12, 15]);
    expect(batas("P", 5)).toEqual([11, 14]);
  });

  it("umur yang tidak diketahui tidak dinilai dengan rujukan anak", () => {
    expect(batas("L", null)).toEqual([13, 17]);
  });

  it("membawa batas kritis dan kunci parameternya", () => {
    expect(susunBaris(PESANAN, [tes([parameter(RUJUKAN)])], { gender: "L", usia: 40 })).toEqual([{
      rowKey: "dl:hb", labTestId: "dl", labParameterId: "hb", kode: "DL", nama: "Hemoglobin", kategori: "Hematologi",
      satuan: "g/dL", rujukanStr: "13 – 17", nilaiMin: 13, nilaiMax: 17, criticalLow: 7, criticalHigh: 20,
    }]);
  });

  it("tes yang tidak ada di katalog menjadi satu baris tanpa rujukan", () => {
    const [baris] = susunBaris(PESANAN, [], { gender: "L", usia: 40 });
    expect(baris).toMatchObject({ rowKey: "item-1", nama: "Darah lengkap", rujukanStr: "—" });
    expect(flagHasil("3", baris)).toBe("N");
  });
});

describe("penanda hasil", () => {
  it("membaca desimal berkoma dan mendahulukan batas kritis", () => {
    expect(flagHasil("4", kalium)).toBe("N");
    expect(flagHasil("5,4", kalium)).toBe("H");
    expect(flagHasil("3,1", kalium)).toBe("L");
    expect(flagHasil(" 6,5 ", kalium)).toBe("C");
  });

  it("kosong untuk nilai yang bukan angka", () => {
    expect(flagHasil(undefined, kalium)).toBeUndefined();
    expect(flagHasil("Positif", kalium)).toBeUndefined();
  });

  it("menyebut nilai kritis beserta batas yang dilewati", () => {
    const hasil = [{ ...kalium, nilai: "6,5" }, { ...kalium, rowKey: "b", nilai: "2" }, { ...kalium, rowKey: "c", nilai: "4" }, kalium];
    expect(nilaiKritis(hasil)).toEqual([
      { rowKey: "tes:kalium", testNama: "Kalium", nilai: "6,5 mmol/L", threshold: "> 6.2 mmol/L" },
      { rowKey: "b", testNama: "Kalium", nilai: "2 mmol/L", threshold: "< 2.8 mmol/L" },
    ]);
  });
});
