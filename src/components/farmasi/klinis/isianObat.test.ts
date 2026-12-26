import { expect, it } from "vitest";
import { saringObat } from "./isianObat";

const TERSEDIA = [{ resepItemId: "b", nama: "Seftriakson 1 g" }];

it("obat yang resepnya dibatalkan dilepas dari isian, sisanya tetap", () => {
  expect(saringObat({ obat: ["a", "b"], uraian: "Ruam" }, TERSEDIA)).toEqual({ obat: ["b"], uraian: "Ruam" });
  expect(saringObat({ obat: "a", tujuan: "Kadar" }, TERSEDIA)).toEqual({ obat: null, tujuan: "Kadar" });
});

it("isian yang masih sesuai tidak diubah", () => {
  for (const isian of [{ obat: ["b"] }, { obat: "b" }, { obat: null }]) expect(saringObat(isian, TERSEDIA)).toBe(isian);
});
