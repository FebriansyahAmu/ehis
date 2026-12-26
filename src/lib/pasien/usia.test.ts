import { describe, expect, it } from "vitest";
import { labelUsia, usiaTahun } from "./usia";

describe("label usia", () => {
  const usia = (lahir: string | null) => labelUsia(lahir, "2026-12-26");

  it("memakai satuan yang cukup rinci untuk menghitung dosis anak", () => {
    expect(usia("1971-03-02")).toBe("55 th");
    expect(usia("2024-09-26")).toBe("2 th 3 bln");
    expect(usia("2024-12-26")).toBe("2 th");
    expect(usia("2026-04-10")).toBe("8 bln");
    expect(usia("2026-12-14")).toBe("12 hari");
  });

  it("kosong bila tanggal lahirnya tidak ada", () => {
    expect(usia(null)).toBeNull();
  });
});

describe("usia tahun", () => {
  it("bertambah tepat pada hari ulang tahun", () => {
    expect(usiaTahun("2000-12-23T00:00:00.000Z", "2026-12-22")).toBe(25);
    expect(usiaTahun("2000-12-23T00:00:00.000Z", "2026-12-23")).toBe(26);
    expect(usiaTahun("2000-02-10", "2026-12-01")).toBe(26);
  });

  it("tidak diketahui bila tanggal lahir kosong, dan tidak pernah negatif", () => {
    expect(usiaTahun(null, "2026-12-22")).toBeNull();
    expect(usiaTahun("", "2026-12-22")).toBeNull();
    expect(usiaTahun("2027-01-01", "2026-12-22")).toBe(0);
  });
});
