import { describe, expect, it } from "vitest";
import { bisaDiterima, hariTerlewat } from "./penerimaan";

const HARI_INI = "2026-12-24";
const KEMARIN = "2026-12-23";
const BESOK = "2026-12-25";

const keadaan = (unit: string, status: string, hari = HARI_INI, callState: string | null = "Idle") => ({
  unit,
  status,
  hari,
  callState,
});

describe("bisaDiterima", () => {
  it("rawat jalan hari ini harus dipanggil dahulu", () => {
    expect(bisaDiterima(keadaan("RawatJalan", "Registered"), HARI_INI)).toBe(false);
    expect(bisaDiterima(keadaan("RawatJalan", "Queued"), HARI_INI)).toBe(false);
    expect(bisaDiterima(keadaan("RawatJalan", "Queued", HARI_INI, "Dipanggil"), HARI_INI)).toBe(true);
  });

  it("rawat jalan hari sebelumnya langsung diterima, tanpa dipanggil di layar hari ini", () => {
    expect(bisaDiterima(keadaan("RawatJalan", "Registered", KEMARIN), HARI_INI)).toBe(true);
    expect(bisaDiterima(keadaan("RawatJalan", "Queued", KEMARIN), HARI_INI)).toBe(true);
  });

  it("rawat jalan untuk hari lain belum bisa diterima", () => {
    expect(bisaDiterima(keadaan("RawatJalan", "Registered", BESOK), HARI_INI)).toBe(false);
  });

  it("IGD dan rawat inap diterima langsung sesudah didaftarkan", () => {
    expect(bisaDiterima(keadaan("IGD", "Registered"), HARI_INI)).toBe(true);
    expect(bisaDiterima(keadaan("RawatInap", "Registered", KEMARIN), HARI_INI)).toBe(true);
    expect(bisaDiterima(keadaan("RawatInap", "Queued", KEMARIN), HARI_INI)).toBe(false);
  });

  it.each(["InService", "Completed", "Cancelled"])("kunjungan %s tidak diterima lagi", (status) => {
    expect(bisaDiterima(keadaan("RawatJalan", status, KEMARIN), HARI_INI)).toBe(false);
  });
});

describe("hariTerlewat", () => {
  it("hanya berlaku untuk rawat jalan", () => {
    expect(hariTerlewat({ unit: "RawatJalan", hari: KEMARIN }, HARI_INI)).toBe(true);
    expect(hariTerlewat({ unit: "RawatJalan", hari: HARI_INI }, HARI_INI)).toBe(false);
    expect(hariTerlewat({ unit: "RawatInap", hari: KEMARIN }, HARI_INI)).toBe(false);
  });
});
