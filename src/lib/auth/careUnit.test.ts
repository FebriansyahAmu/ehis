import { describe, expect, it } from "vitest";
import { bolehDiArea } from "./aksesArea";
import { areaKerjaDariUnitKerja, careUnitsFromUnitKerja } from "./careUnit";

describe("unit kerja pegawai", () => {
  it.each([
    ["ICU", ["RawatInap"], ["Intensif"]],
    ["NICU, PICU", ["RawatInap"], ["Intensif"]],
    ["Ruang Intensif Jantung", ["RawatInap"], ["Intensif"]],
    ["Rawat Inap", ["RawatInap"], ["RawatInap"]],
    ["Rawat Inap, ICCU", ["RawatInap"], ["RawatInap", "Intensif"]],
    ["IGD, Rawat Jalan", ["IGD", "RawatJalan"], ["IGD", "RawatJalan"]],
    ["Bangsal Isolasi", ["RawatInap"], ["RawatInap"]],
    ["Farmasi", [], []],
    [null, [], []],
  ])("%s", (unitKerja, careUnits, area) => {
    expect(careUnitsFromUnitKerja(unitKerja)).toEqual(careUnits);
    expect(areaKerjaDariUnitKerja(unitKerja)).toEqual(area);
  });
});

describe("akses menurut area pasien", () => {
  const bangsal = { areaKerja: ["RawatInap"], pegawaiId: "p-1" };
  const pasienIcu = { area: "Intensif", areaLain: ["RawatInap", "Intensif"], dpjpPegawaiId: "p-9" } as const;

  it("petugas area pasien boleh menulis, petugas area asal hanya membaca", () => {
    expect(bolehDiArea({ areaKerja: ["Intensif"], pegawaiId: "p-2" }, pasienIcu, "tulis")).toBe(true);
    expect(bolehDiArea(bangsal, pasienIcu, "baca")).toBe(true);
    expect(bolehDiArea(bangsal, pasienIcu, "tulis")).toBe(false);
  });

  it("DPJP boleh di mana pun pasiennya, area yang tidak pernah merawat tidak boleh", () => {
    expect(bolehDiArea({ ...bangsal, pegawaiId: "p-9" }, pasienIcu, "tulis")).toBe(true);
    expect(bolehDiArea(bangsal, { ...pasienIcu, areaLain: [] }, "baca")).toBe(false);
    expect(bolehDiArea({ ...bangsal, pegawaiId: "" }, { ...pasienIcu, dpjpPegawaiId: null }, "tulis")).toBe(false);
  });
});
