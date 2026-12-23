import { describe, expect, it } from "vitest";
import {
  nomorBerlaku,
  nomorDatang,
  nomorDiPoli,
  nomorFarmasi,
  nomorFarmasiDitunggu,
  nomorPoli,
  nomorTampil,
} from "./nomorAntrean";

const DI_LOKET = {
  awalan: "A",
  angka: 1,
  poliAwalan: null,
  poliAngka: null,
  farmasiAwalan: null,
  farmasiAngka: null,
};
const DI_POLI = { ...DI_LOKET, poliAwalan: "INT", poliAngka: 3 };
const DI_FARMASI = { ...DI_POLI, farmasiAwalan: "G", farmasiAngka: 5 };

describe("nomorAntrean", () => {
  it("nomor kedatangan tidak berubah sesudah nomor poli terbit", () => {
    expect([nomorDatang(DI_LOKET), nomorDatang(DI_POLI)]).toEqual(["A-01", "A-01"]);
  });

  it("nomor poli baru ada sesudah didaftarkan, lalu menjadi nomor yang berlaku", () => {
    expect([nomorPoli(DI_LOKET), nomorPoli(DI_POLI)]).toEqual([null, "INT-03"]);
    expect([nomorBerlaku(DI_LOKET), nomorBerlaku(DI_POLI)]).toEqual(["A-01", "INT-03"]);
  });

  it("di farmasi nomor farmasinya yang berlaku, poli tetap memakai nomor polinya", () => {
    expect([nomorFarmasi(DI_POLI), nomorFarmasi(DI_FARMASI)]).toEqual([null, "G-05"]);
    expect([nomorBerlaku(DI_FARMASI), nomorDiPoli(DI_FARMASI), nomorDatang(DI_FARMASI)]).toEqual(["G-05", "INT-03", "A-01"]);
  });

  it.each([
    ["MenungguFarmasi", "G-05"],
    ["DipanggilFarmasi", "G-05"],
    ["DilayaniPoli", null],
    ["Selesai", null],
  ])("nomor farmasi yang ditunggu saat %s: %s", (status, nomor) => {
    expect(nomorFarmasiDitunggu({ ...DI_FARMASI, status })).toBe(nomor);
  });

  it("layar petugas menampilkan nomor yang sedang berlaku", () => {
    const nomor = { nomor: "A-01", nomorPoli: null, nomorFarmasi: null };
    expect(nomorTampil(nomor)).toBe("A-01");
    expect(nomorTampil({ ...nomor, nomorPoli: "INT-03" })).toBe("INT-03");
    expect(nomorTampil({ ...nomor, nomorPoli: "INT-03", nomorFarmasi: "G-05" })).toBe("G-05");
  });
});
