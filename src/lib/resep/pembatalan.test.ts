import { describe, expect, it } from "vitest";
import { statusBisaDibatalkan } from "./pembatalan";

describe("resep yang masih bisa dibatalkan dokter", () => {
  it.each([
    ["RawatJalan", "Diterima", true],
    ["RawatInap", "Diterima", false],
    ["IGD", "Diterima", false],
    ["RawatJalan", "Dikembalikan", true],
    ["RawatInap", "Menunggu", true],
    ["RawatJalan", "Ditelaah", false],
    ["RawatJalan", "Selesai", false],
  ])("%s, %s → %s", (unit, status, bisa) => {
    expect(statusBisaDibatalkan(unit).includes(status)).toBe(bisa);
  });
});
