import { describe, expect, it } from "vitest";
import { JENIS_INTENSIF, JENIS_RUANGAN } from "./jenisRuangan";
import { kodeRuangan } from "./kodeSatuSehat";

const kode = (jenis: string) => kodeRuangan(jenis).map((k) => k.kode);

describe("kode SATUSEHAT menurut jenis ruangan", () => {
  it("setiap ruang intensif punya kode Kemenkes sendiri, ditulis paling depan", () => {
    const utama = JENIS_INTENSIF.map((jenis) => kodeRuangan(jenis)[0]);
    expect(utama.every((k) => k?.daftar === "kemenkes")).toBe(true);
    expect(new Set(utama.map((k) => k?.kode)).size).toBe(JENIS_INTENSIF.length);
  });

  it("HCU tidak meminjam kode ICU milik HL7", () => {
    expect(kode("HCU")).toEqual(["RT0013"]);
  });

  it("satu jenis paling banyak satu kode per daftar", () => {
    for (const jenis of JENIS_RUANGAN) {
      const daftar = kodeRuangan(jenis).map((k) => k.daftar);
      expect(new Set(daftar).size).toBe(daftar.length);
    }
  });

  it("jenis yang tidak dikenal atau tempat simpan tidak punya kode", () => {
    expect(kode("Gudang")).toEqual([]);
    expect(kode("toString")).toEqual([]);
  });
});
