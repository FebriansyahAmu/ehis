import { describe, expect, it } from "vitest";
import { praCekIdrg } from "./praCekIdrg";

const dasar = { gender: "P" as const, umurTahun: 40 };
const kode = (dx: string[], px: string[] = []) => praCekIdrg({ ...dasar, dx, px }).map((t) => t.kode);

describe("pra-cek ungroupable iDRG (C-E2)", () => {
  it("kelamin & umur", () => {
    expect(praCekIdrg({ dx: ["O80.0"], px: [], gender: "L", umurTahun: 30 }).map((t) => t.kode)).toContain("3611199");
    expect(praCekIdrg({ dx: ["P07.1"], px: [], gender: "P", umurTahun: 3 }).map((t) => t.kode)).toEqual(["3611299"]);
  });

  it("prosedur pelengkap: stent tanpa jumlah stent", () => {
    expect(kode(["I21.0"], ["36.06", "37.22", "88.56", "00.40"])).toEqual(["3615229"]);
    expect(kode(["I21.0"], ["36.06", "37.22", "88.56", "00.40", "00.45"])).toEqual([]);
  });

  it("pasangan radioterapi & kemoterapi (dx ⇄ px)", () => {
    expect(kode(["Z51.0", "C50.9"])).toEqual(["36001x9"]);
    expect(kode(["C50.9"], ["92.24"])).toEqual(["36002x9"]);
    expect(kode(["Z510", "C50.9"], ["92.24"])).toEqual([]);
    expect(kode(["C50.9"], ["99.25"])).toEqual(["36003x9"]);
    expect(kode(["Z51.1", "C50.9"], ["99.25"])).toEqual([]);
  });
});
