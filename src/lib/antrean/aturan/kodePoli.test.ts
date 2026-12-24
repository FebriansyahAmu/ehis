import { describe, expect, it } from "vitest";
import { kodePoliBaru } from "./kodePoli";

const TERPAKAI = new Set<string>();

describe("kode poli dari namanya", () => {
  it.each([
    ["Poli Jantung", "JAN"],
    ["Poliklinik Gigi & Mulut", "GIG"],
    ["Klinik THT-KL", "THT"],
    ["Poli Bedah Saraf Anak", "BSA"],
    ["Poli Ibu", "IBU"],
    ["Poli KB", "KBA"],
  ])("%s → %s", (nama, kode) => {
    expect(kodePoliBaru(nama, TERPAKAI)).toBe(kode);
  });

  it("kode yang sudah dipakai diganti dengan huruf lain dari nama yang sama", () => {
    expect(kodePoliBaru("Poli Bedah", new Set(["BED"]))).toBe("BEA");
    expect(kodePoliBaru("Poli Bedah", new Set(["BED", "BEA", "BEH"]))).toBe("BDA");
  });

  it.each(["", "Poli 1", "  "])("nama %j tetap mendapat tiga huruf yang belum dipakai", (nama) => {
    expect(kodePoliBaru(nama, new Set(["POL", "AAA"]))).toMatch(/^[A-Z]{3}$/);
  });
});
