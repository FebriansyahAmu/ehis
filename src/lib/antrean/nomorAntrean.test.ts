import { describe, expect, it } from "vitest";
import { nomorBerlaku, nomorDatang, nomorPoli, nomorTampil } from "./nomorAntrean";

const DI_LOKET = { awalan: "A", angka: 1, poliAwalan: null, poliAngka: null };
const DI_POLI = { ...DI_LOKET, poliAwalan: "INT", poliAngka: 3 };

describe("nomorAntrean", () => {
  it("nomor kedatangan tidak berubah sesudah nomor poli terbit", () => {
    expect([nomorDatang(DI_LOKET), nomorDatang(DI_POLI)]).toEqual(["A-01", "A-01"]);
  });

  it("nomor poli baru ada sesudah didaftarkan, lalu menjadi nomor yang berlaku", () => {
    expect([nomorPoli(DI_LOKET), nomorPoli(DI_POLI)]).toEqual([null, "INT-03"]);
    expect([nomorBerlaku(DI_LOKET), nomorBerlaku(DI_POLI)]).toEqual(["A-01", "INT-03"]);
  });

  it("layar petugas menampilkan nomor yang sedang berlaku", () => {
    expect(nomorTampil({ nomor: "A-01", nomorPoli: null })).toBe("A-01");
    expect(nomorTampil({ nomor: "A-01", nomorPoli: "INT-03" })).toBe("INT-03");
  });
});
