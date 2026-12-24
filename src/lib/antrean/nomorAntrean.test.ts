import { describe, expect, it } from "vitest";
import {
  nomorBerlaku,
  nomorDatang,
  nomorDiPoli,
  nomorFarmasi,
  nomorPoli,
  nomorTampil,
} from "./nomorAntrean";

const DI_LOKET = {
  awalan: "A",
  angka: 1,
  poliAwalan: null,
  poliAngka: null,
  farmasiAngka: null,
};
const DI_POLI = { ...DI_LOKET, poliAwalan: "INT", poliAngka: 3 };
const DI_FARMASI = { ...DI_POLI, farmasiAngka: 5 };

describe("nomorAntrean", () => {
  it("nomor kedatangan tidak berubah sesudah nomor poli terbit", () => {
    expect([nomorDatang(DI_LOKET), nomorDatang(DI_POLI)]).toEqual(["A-01", "A-01"]);
  });

  it("nomor poli baru ada sesudah didaftarkan, lalu menjadi nomor yang berlaku", () => {
    expect([nomorPoli(DI_LOKET), nomorPoli(DI_POLI)]).toEqual([null, "INT-03"]);
    expect([nomorBerlaku(DI_LOKET), nomorBerlaku(DI_POLI)]).toEqual(["A-01", "INT-03"]);
  });

  it("di farmasi nomor farmasinya yang berlaku, poli tetap memakai nomor polinya", () => {
    expect([nomorFarmasi(DI_POLI), nomorFarmasi(DI_FARMASI)]).toEqual([null, "FA-005"]);
    expect([nomorBerlaku(DI_FARMASI), nomorDiPoli(DI_FARMASI), nomorDatang(DI_FARMASI)]).toEqual(["FA-005", "INT-03", "A-01"]);
  });

  it("nomor farmasi tetap tiga angka, lalu memanjang bila lewat 999", () => {
    expect([1, 42, 1000].map((farmasiAngka) => nomorFarmasi({ farmasiAngka }))).toEqual(["FA-001", "FA-042", "FA-1000"]);
  });

  it("layar petugas menampilkan nomor yang sedang berlaku", () => {
    const nomor = { nomor: "A-01", nomorPoli: null, nomorFarmasi: null };
    expect(nomorTampil(nomor)).toBe("A-01");
    expect(nomorTampil({ ...nomor, nomorPoli: "INT-03" })).toBe("INT-03");
    expect(nomorTampil({ ...nomor, nomorPoli: "INT-03", nomorFarmasi: "FA-005" })).toBe("FA-005");
  });
});
