import { describe, expect, it } from "vitest";
import type { HasilItem } from "../../labShared";
import { HASIL_KOSONG, bisaDiisi, pasangNilai, susunNilai, ubahNilai } from "./isianHasil";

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

  it("hanya mengirim kunci parameter dan nilainya", () => {
    expect(susunNilai([baris({ nilai: " 6,5 " }), baris({ rowKey: "b", nilai: "  " })])).toEqual([
      { rowKey: "tes:kalium", nilai: "6,5" },
      { rowKey: "b", nilai: undefined },
    ]);
  });
});
