import { describe, expect, it } from "vitest";
import { dalamCakupan } from "./aksesArea";
import { areaKerjaDariUnitKerja, careUnitsFromUnitKerja } from "./careUnit";

const petugas = (unitKerja: string, lain: object = {}) => ({
  isSuperuser: false,
  isGlobal: false,
  permissions: new Set<string>(),
  careUnits: careUnitsFromUnitKerja(unitKerja),
  areaKerja: areaKerjaDariUnitKerja(unitKerja),
  ...lain,
});

const DI_IGD = { unit: "IGD", areaRawat: "IGD" } as const;
const IGD_DI_ICU = { unit: "IGD", areaRawat: "Intensif" } as const;
const INAP_DI_ICU = { unit: "RawatInap", areaRawat: "Intensif" } as const;

describe("dalamCakupan", () => {
  it("membuka pasien IGD bagi petugas ICU hanya selama pasiennya di ruangan intensif", () => {
    const icu = petugas("ICU");
    expect(dalamCakupan(icu, IGD_DI_ICU)).toBe(true);
    expect(dalamCakupan(icu, INAP_DI_ICU)).toBe(true);
    expect(dalamCakupan(icu, DI_IGD)).toBe(false);
  });

  it("tetap membuka pasien IGD di ICU bagi petugas IGD, tetapi tidak bagi petugas bangsal", () => {
    expect(dalamCakupan(petugas("IGD"), IGD_DI_ICU)).toBe(true);
    expect(dalamCakupan(petugas("Rawat Inap"), IGD_DI_ICU)).toBe(false);
  });

  it("tidak menambah hak akun tanpa unit kerja dan tidak membatasi akun tanpa batas unit", () => {
    expect(dalamCakupan(petugas(""), IGD_DI_ICU)).toBe(false);
    expect(dalamCakupan(petugas("", { isGlobal: true }), DI_IGD)).toBe(true);
  });
});
