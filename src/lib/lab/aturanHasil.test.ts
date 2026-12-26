import { describe, expect, it } from "vitest";
import type { LabParameterDTO, LabRujukanDTO, LabTestDTO } from "@/lib/schemas/master/labTest";
import type { Umur } from "@/lib/pasien/usia";
import { flagHasil, nilaiKritis, susunBaris, type BarisHasil } from "./aturanHasil";

const parameter = (rujukan: LabRujukanDTO[], ubahan: Partial<LabParameterDTO> = {}): LabParameterDTO => ({
  id: "hb", nama: "Hemoglobin", satuan: "g/dL", tipeHasil: "Numerik", rujukan,
  criticalLow: 7, criticalHigh: 20, urutan: 0, loincCode: null, loincDisplay: null, ...ubahan,
});

const tes = (parameters: LabParameterDTO[]): LabTestDTO => ({
  id: "dl", kode: "DL", nama: "Darah lengkap", kategori: "Hematologi", spesimenSnomed: null,
  poct: false, batasTambahanJam: null, status: "Aktif", loincCode: null, loincDisplay: null, parameters,
});

const PESANAN = [{ id: "item-1", labTestId: "dl", kode: "DL-lama", nama: "Darah lengkap", kategori: "Hematologi" }];

const RUJUKAN: LabRujukanDTO[] = [
  { gender: "LP", usiaMax: 12, low: 11, high: 14 },
  { gender: "L", usiaMin: 13, low: 13, high: 17 },
  { gender: "P", usiaMin: 13, low: 12, high: 15 },
];

const UMUR_40: Umur = { tahun: 40, bulan: 480, hari: 14_610 };
const UMUR_5: Umur = { tahun: 5, bulan: 60, hari: 1_826 };

const kalium: BarisHasil = {
  rowKey: "tes:kalium", kode: "K", nama: "Kalium", kategori: "Kimia Klinik", satuan: "mmol/L",
  rujukanStr: "3.5 – 5.1", nilaiMin: 3.5, nilaiMax: 5.1, criticalLow: 2.8, criticalHigh: 6.2,
};

describe("baris hasil dari katalog", () => {
  const batas = (gender: "L" | "P", umur: Umur | null) => {
    const [baris] = susunBaris(PESANAN, [tes([parameter(RUJUKAN)])], { gender, umur });
    return [baris.nilaiMin, baris.nilaiMax];
  };

  it("memakai rujukan menurut jenis kelamin dan umur", () => {
    expect(batas("L", UMUR_40)).toEqual([13, 17]);
    expect(batas("P", UMUR_40)).toEqual([12, 15]);
    expect(batas("P", UMUR_5)).toEqual([11, 14]);
  });

  it("umur yang tidak diketahui tidak dinilai dengan rujukan anak", () => {
    expect(batas("L", null)).toEqual([13, 17]);
  });

  it("membawa batas kritis dan kunci parameternya", () => {
    expect(susunBaris(PESANAN, [tes([parameter(RUJUKAN)])], { gender: "L", umur: UMUR_40 })).toEqual([{
      rowKey: "dl:hb", labTestId: "dl", labParameterId: "hb", kode: "DL", nama: "Hemoglobin", kategori: "Hematologi",
      satuan: "g/dL", rujukanStr: "13 – 17", nilaiMin: 13, nilaiMax: 17, criticalLow: 7, criticalHigh: 20,
    }]);
  });

  it("tes yang tidak ada di katalog menjadi satu baris tanpa rujukan", () => {
    const [baris] = susunBaris(PESANAN, [], { gender: "L", umur: UMUR_40 });
    expect(baris).toMatchObject({ rowKey: "item-1", nama: "Darah lengkap", rujukanStr: "—" });
    expect(flagHasil("3", baris)).toBeUndefined();
  });

  it("batas kritis menurut umur mengalahkan batas parameter", () => {
    const rujukan: LabRujukanDTO[] = [{ gender: "LP", usiaMax: 12, low: 11, high: 14, criticalLow: 6 }];
    const [anak] = susunBaris(PESANAN, [tes([parameter(rujukan)])], { gender: "L", umur: UMUR_5 });
    expect([anak.criticalLow, anak.criticalHigh]).toEqual([6, 20]);
  });

  it("tanpa rujukan untuk umurnya, hasil tidak disebut normal tetapi tetap diperiksa batas kritisnya", () => {
    const dewasaSaja: LabRujukanDTO[] = [{ gender: "LP", usiaMin: 18, low: 12, high: 16 }];
    const [anak] = susunBaris(PESANAN, [tes([parameter(dewasaSaja)])], { gender: "L", umur: UMUR_5 });
    expect(anak.rujukanStr).toBe("Belum ada untuk umur ini");
    expect(flagHasil("13", anak)).toBeUndefined();
    expect(flagHasil("5", anak)).toBe("C");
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

  it("hasil batas alat yang bisa mencapai batas kritis dianggap kritis", () => {
    const gula = { nilaiMin: 70, nilaiMax: 140, criticalLow: 50, criticalHigh: 500 };
    expect(["> 500", "≥500", "HI", "<20", "LO", "480-520"].map((n) => flagHasil(n, gula))).toEqual(["C", "C", "C", "C", "C", "C"]);
  });

  it("batas alat tanpa batas kritis: hanya diberi penanda bila pasti", () => {
    const troponin = { nilaiMin: 0, nilaiMax: 0.04 };
    expect(flagHasil("<0,01", troponin)).toBe("N");
    expect(flagHasil(">50", troponin)).toBe("H");
    expect(flagHasil("<0,1", troponin)).toBeUndefined();
    expect(flagHasil("<20", { nilaiMin: 70, nilaiMax: 140 })).toBe("L");
  });

  it("rentang sedimen dinilai dari ujungnya", () => {
    const sedimen = { nilaiMin: 0, nilaiMax: 5 };
    expect(["0-1", "3-6", "10-15"].map((n) => flagHasil(n, sedimen))).toEqual(["N", "H", "H"]);
  });

  it("hasil tanpa rujukan tidak disebut normal", () => {
    expect(["5", "+2", "1/320"].map((n) => flagHasil(n, {}))).toEqual([undefined, undefined, undefined]);
  });

  it("menyebut nilai kritis beserta batas yang dilewati", () => {
    const hasil = [{ ...kalium, nilai: "6,5" }, { ...kalium, rowKey: "b", nilai: "2" }, { ...kalium, rowKey: "c", nilai: "4" }, { ...kalium, rowKey: "d", nilai: ">10" }, kalium];
    expect(nilaiKritis(hasil)).toEqual([
      { rowKey: "tes:kalium", testNama: "Kalium", nilai: "6,5 mmol/L", threshold: "> 6.2 mmol/L" },
      { rowKey: "b", testNama: "Kalium", nilai: "2 mmol/L", threshold: "< 2.8 mmol/L" },
      { rowKey: "d", testNama: "Kalium", nilai: ">10 mmol/L", threshold: "> 6.2 mmol/L" },
    ]);
  });
});
