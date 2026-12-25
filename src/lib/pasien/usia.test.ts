import { describe, expect, it } from "vitest";
import { usiaTahun } from "./usia";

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
