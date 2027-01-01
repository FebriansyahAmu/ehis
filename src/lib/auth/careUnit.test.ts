import { describe, expect, it } from "vitest";
import { areaKerjaDariUnitKerja, careUnitsFromUnitKerja, tempatTugas } from "./careUnit";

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

describe("tempat tugas", () => {
  it.each([
    ["ruangan ICU menambah Perawatan Intensif", "Rawat Inap", ["ICU"], ["RawatInap"], ["RawatInap", "Intensif"]],
    ["ruangan saja sudah cukup", null, ["NICU", "IGD"], ["RawatInap", "IGD"], ["Intensif", "IGD"]],
    ["ruangan yang sama dengan unit kerjanya tidak digandakan", "Poli Dalam", ["Rawat_Jalan"], ["RawatJalan"], ["RawatJalan"]],
    ["ruangan penunjang tidak memberi area rawat", "Farmasi", ["Farmasi", "Laboratorium"], [], []],
  ])("%s", (_nama, unitKerja, jenis, careUnits, areaKerja) => {
    expect(tempatTugas(unitKerja, jenis)).toEqual({ careUnits, areaKerja });
  });
});
