import { describe, expect, it } from "vitest";
import { KelasRawat as KelasPrisma, LocationType as JenisPrisma } from "@/generated/prisma/enums";
import {
  hariIcu, JENIS_INTENSIF, JENIS_LAMA, JENIS_RUANGAN, KELAS_RAWAT, kelasRuangan, labelKelas, ruangInap, ruangIntensif, urutanTarifKhusus,
} from "./jenisRuangan";

describe("jenis ruangan", () => {
  it("sama dengan enum di database", () => {
    expect([...JENIS_RUANGAN, ...JENIS_LAMA].sort()).toEqual(Object.values(JenisPrisma).sort());
    expect([...KELAS_RAWAT].sort()).toEqual(Object.values(KelasPrisma).sort());
  });

  it("semua ruang intensif menerima pasien rawat inap, isolasi bukan intensif", () => {
    expect(JENIS_INTENSIF.every(ruangInap)).toBe(true);
    expect(ruangIntensif("Isolasi")).toBe(false);
    expect(ruangInap("Isolasi")).toBe(true);
    expect(ruangInap("IGD")).toBe(false);
  });
});

describe("kelasRuangan", () => {
  it.each([
    ["NICU", null, "NICU"],
    ["ICU", "Kelas_1", "ICU"],
    ["Rawat_Inap", "Kelas_1", "Kelas_1"],
    ["Rawat_Inap", null, "Kelas_3"],
    ["Rawat_Inap", "—", "Kelas_3"],
    ["IGD", "Kelas_1", null],
  ])("%s berkelas %s → %s", (locationType, kelas, hasil) => {
    expect(kelasRuangan({ locationType, kelas })).toBe(hasil);
  });
});

describe("hari ICU", () => {
  it("HCU ikut pengaturan rumah sakit, intensif lain selalu dihitung", () => {
    expect(hariIcu("HCU", false)).toBe(false);
    expect(hariIcu("HCU", true)).toBe(true);
    expect(hariIcu("PICU", false)).toBe(true);
    expect(hariIcu("Kelas_1", true)).toBe(false);
    expect(hariIcu(null, true)).toBe(false);
  });
});

describe("tarif dan nama kelas", () => {
  it("ruang intensif tanpa tarif sendiri memakai tarif ICU", () => {
    expect(urutanTarifKhusus("NICU")).toEqual(["NICU", "ICU"]);
    expect(urutanTarifKhusus("ICU")).toEqual(["ICU"]);
    expect(urutanTarifKhusus("Isolasi")).toEqual(["Isolasi"]);
  });

  it("kelas yang tidak dikenal tetap terbaca", () => {
    expect(labelKelas("Intensif_Lain")).toBe("Intensif lain");
    expect(labelKelas("Kelas_9")).toBe("Kelas 9");
  });
});
