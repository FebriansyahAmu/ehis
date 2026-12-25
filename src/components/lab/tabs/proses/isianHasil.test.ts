import { describe, expect, it } from "vitest";
import type { HasilItem } from "../../labShared";
import { HASIL_KOSONG, bisaDiisi, nilaiKritis, pasangNilai, susunNilai, ubahNilai } from "./isianHasil";

const baris = (ubahan: Partial<HasilItem> = {}): HasilItem => ({
  rowKey: "tes:kalium",
  kode: "K",
  nama: "Kalium",
  kategori: "Kimia Klinik",
  satuan: "mmol/L",
  rujukanStr: "3.5 – 5.1",
  nilaiMin: 3.5,
  nilaiMax: 5.1,
  criticalLow: 2.8,
  criticalHigh: 6.2,
  ...ubahan,
});

describe("isian hasil", () => {
  it("hanya bisa diisi sesudah order diterima dan sebelum divalidasi", () => {
    expect(bisaDiisi({ status: "Diterima" })).toBe(true);
    expect(bisaDiisi({ status: "Menunggu" })).toBe(false);
    expect(bisaDiisi({ status: "Divalidasi" })).toBe(false);
    expect(bisaDiisi({ status: "Selesai" })).toBe(false);
  });

  it("mengosongkan nilai mengembalikan isian ke keadaan awal", () => {
    const terisi = ubahNilai(HASIL_KOSONG, "tes:kalium", "4,1");
    expect(terisi.nilai).toEqual({ "tes:kalium": "4,1" });
    expect(ubahNilai(terisi, "tes:kalium", "")).toEqual(HASIL_KOSONG);
    expect(HASIL_KOSONG.nilai).toEqual({});
  });

  it("memasang nilai ke baris menurut kuncinya", () => {
    const natrium = baris({ rowKey: "tes:natrium", nama: "Natrium" });
    const hasil = pasangNilai([baris(), natrium], ubahNilai(HASIL_KOSONG, "tes:natrium", "140"));
    expect(hasil.map((h) => h.nilai)).toEqual([undefined, "140"]);
  });

  it("menyebut nilai yang melewati batas kritis beserta batasnya", () => {
    const hasil = [baris({ nilai: "6,5" }), baris({ rowKey: "b", nama: "Natrium", nilai: "4" }), baris({ rowKey: "c" })];
    expect(nilaiKritis(hasil)).toEqual([
      { testNama: "Kalium", nilai: "6,5 mmol/L", threshold: "> 6.2 mmol/L", confirmed: false },
    ]);
  });

  it("mengirim angka bertitik dengan penanda yang dihitung ulang", () => {
    const [kalium, kosong] = susunNilai([baris({ nilai: " 6,5 ", flag: "N" }), baris({ rowKey: "b", nilai: "  " })]);
    expect(kalium).toMatchObject({ rowKey: "tes:kalium", nilai: "6.5", flag: "C" });
    expect(kosong.nilai).toBeUndefined();
    expect(kosong.flag).toBeUndefined();
  });
});
