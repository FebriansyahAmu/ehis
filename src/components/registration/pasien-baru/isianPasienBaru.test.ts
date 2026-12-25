import { describe, expect, it } from "vitest";
import { bukaIsian, isianAwal } from "./isianPasienBaru";

const awal = isianAwal({ nama: "Siti" });
const draf = {
  isi: { ...awal, form: { ...awal.form, namaLengkap: "SITI AMINAH", nik: "3201010101010001" }, step: 2 },
  pada: 1_000,
};

describe("isianAwal", () => {
  it("membersihkan isian bawaan", () => {
    expect(isianAwal({ nik: "3201 0101-0101 0001 99", nama: "siti", tglLahir: "1-2-1990" }).form).toMatchObject({
      nik: "3201010101010001", namaLengkap: "SITI", tanggalLahir: "",
    });
  });
});

describe("bukaIsian", () => {
  it("mulai kosong bila tidak ada draf", () => {
    expect(bukaIsian(null)).toEqual({ isian: isianAwal(), catatan: null });
  });

  it("melanjutkan draf saat dibuka tanpa isian bawaan atau untuk pasien yang sama", () => {
    for (const prefill of [undefined, { nama: "siti" }, { nama: "Siti Aminah" }, { nik: "3201010101010001" }]) {
      expect(bukaIsian(draf, prefill)).toEqual({ isian: draf.isi, catatan: { dilanjutkan: true, draf } });
    }
  });

  it("tidak mencampur draf dengan pasien lain", () => {
    const { isian, catatan } = bukaIsian(draf, { nama: "Budi" });
    expect(isian).toEqual(isianAwal({ nama: "Budi" }));
    expect(catatan).toEqual({ dilanjutkan: false, draf });
  });
});
