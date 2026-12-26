import { describe, expect, it } from "vitest";
import { galatPin } from "./pin";

describe("galatPin", () => {
  it.each(["12345", "1234567", "12a456", ""])("%s bukan enam angka", (pin) => {
    expect(galatPin(pin)).toContain("6 angka");
  });

  it.each(["111111", "121212", "123123", "123456", "654321", "890123", "210987", "112233", "147258"])("%s terlalu mudah ditebak", (pin) => {
    expect(galatPin(pin)).toContain("mudah ditebak");
  });

  it.each(["170985", "850917", "091785", "091985", "198509"])("%s adalah tanggal lahir petugas", (pin) => {
    expect(galatPin(pin, "1985-09-17T00:00:00.000Z")).toContain("tanggal lahir");
    expect(galatPin(pin)).toBeNull();
  });

  it("PIN lain diterima", () => {
    expect(galatPin("482915", "1985-09-17")).toBeNull();
  });
});
