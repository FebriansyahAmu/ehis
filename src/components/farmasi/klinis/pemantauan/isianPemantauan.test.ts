import { describe, expect, it } from "vitest";
import { CatatanKlinisInput } from "@/lib/schemas/farmasi/klinis";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { PARAMETER_KOSONG, PEMANTAUAN_KOSONG, pilihObat, susunPemantauan, ubahBaris, type IsianPemantauan } from "./isianPemantauan";

const ID = "0199c3a0-0000-7000-8000-000000000001";
const galat = (isian: IsianPemantauan) => galatIsian(CatatanKlinisInput.safeParse(susunPemantauan(isian)));

describe("isian pemantauan", () => {
  it("mengisi parameter dari obat yang dipilih, tanpa menebak targetnya", () => {
    const isian = pilihObat(PEMANTAUAN_KOSONG, { resepItemId: ID, nama: "Furosemid 40 mg" });
    expect(isian.parameter.map((p) => p.nama)).toEqual(["Kalium", "Kreatinin", "Produksi urine"]);
    expect(isian.parameter.every((p) => !p.bawah && !p.atas)).toBe(true);
  });

  it("tidak menimpa parameter yang sudah diisi petugas", () => {
    const diisi = { ...PEMANTAUAN_KOSONG, parameter: [{ ...PARAMETER_KOSONG, nama: "INR", bawah: "2" }] };
    expect(pilihObat(diisi, { resepItemId: ID, nama: "Furosemid 40 mg" }).parameter).toEqual(diisi.parameter);
  });

  it("menyebut isian yang kurang per baris", () => {
    expect(galat(PEMANTAUAN_KOSONG)).toEqual({
      obat: "Pilih satu obat yang dipantau",
      tujuan: "Isi tujuan terapinya",
      "parameter.0.nama": "Isi nama parameternya",
      "parameter.0.frekuensi": "Isi kapan diperiksa",
    });
  });

  it("menolak batas yang bukan angka atau terbalik", () => {
    const dasar = { obat: ID, tujuan: "Kalium normal", parameter: [{ nama: "Kalium", satuan: "mmol/L", bawah: "3,5", atas: "5", frekuensi: "Harian" }] };
    expect(galat(dasar)).toEqual({});
    expect(galat({ ...dasar, parameter: ubahBaris(dasar.parameter, 0, { atas: "lima" }) })).toEqual({ "parameter.0.atas": "Tulis dengan angka" });
    expect(galat({ ...dasar, parameter: ubahBaris(dasar.parameter, 0, { atas: "3" }) })).toEqual({ "parameter.0.atas": "Batas atas harus lebih besar dari batas bawah" });
  });
});
